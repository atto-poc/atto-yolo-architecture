import {types} from 'node:util';
const typedArrayPrototype=Object.getPrototypeOf(Float32Array.prototype);
const getLength=Object.getOwnPropertyDescriptor(typedArrayPrototype,'length').get;
const getBuffer=Object.getOwnPropertyDescriptor(typedArrayPrototype,'buffer').get;
// Host-only serialized supervisor. run(input, signal) is trusted; promise settlement
// must mean physical quiescence. No worker callback may retain input after settling.
export function createInferenceSupervisor({capacity,workers,byteBudget,maxElements,maxDetections=256,maxGeneration=2147483647,run}) {
 const bounded=(v,l,h)=>Number.isInteger(v)&&v>=l&&v<=h;
 if(!bounded(capacity,1,64)||!bounded(workers,1,capacity)||!bounded(byteBudget,1,2147483647)||!bounded(maxElements,1,12582912)||!bounded(maxDetections,0,256)||!bounded(maxGeneration,1,2147483647)||typeof run!=='function')throw new RangeError('configuration');
 // Event credits are reserved at admission and released only when polled.
 // Each active job owns a defensive input copy. Downstream runtime workspaces
 // and additional adapter copies are NOT included in this logical budget.
 const jobs=new Map(),queue=[],events=[]; let used=0,active=0,generation=0,closed=false,pumping=false;
 function snapshot(){return Object.freeze({used,active,queued:queue.length,jobs:jobs.size,events:events.length,generation,closed});}
 function terminal(job,status,boxes=[]){
  if(!jobs.has(job.ticket))throw new Error('double settlement');
  if(job.phase==='running'||job.phase==='cancelling')active--;
  used-=job.bytes;jobs.delete(job.ticket);job.input=null;
  events.push(Object.freeze({ticket:job.ticket,status,boxes:Object.freeze(boxes)}));
 }
 function sanitize(result){
  // Reject proxy/exotic array shapes before introspection. Ignore iterators;
  // take only own data descriptors, never execute accessors or inherited fields.
  if(types.isProxy(result)||!Array.isArray(result)||Object.getPrototypeOf(result)!==Array.prototype)throw new RangeError('detections');
  const length=Object.getOwnPropertyDescriptor(result,'length').value;
  if(!bounded(length,0,maxDetections))throw new RangeError('detections');
  const out=[];
  const fields=['x1','y1','x2','y2','score','cls'];
  for(let i=0;i<length;i++){
   const entry=Object.getOwnPropertyDescriptor(result,String(i));
   if(!entry||!Object.hasOwn(entry,'value'))throw new RangeError('detection entry');
   const b=entry.value;
   if(!b||typeof b!=='object'||types.isProxy(b))throw new RangeError('detection');
   const proto=Object.getPrototypeOf(b);
   if(proto!==Object.prototype&&proto!==null)throw new RangeError('detection prototype');
   const values=[];
   for(const field of fields){const d=Object.getOwnPropertyDescriptor(b,field);if(!d||!Object.hasOwn(d,'value'))throw new RangeError('detection field');values.push(d.value);}
   const [x1,y1,x2,y2,score,cls]=values;
   if(![x1,y1,x2,y2].every(v=>bounded(v,0,2048))||x1>=x2||y1>=y2||!bounded(score,0,1000000)||!bounded(cls,0,65535))throw new RangeError('detection');
   out.push(Object.freeze({x1,y1,x2,y2,score,cls}));
  }
  return out;
 }
 async function execute(job){
  let status='failed',boxes=[];
  try{
   const pending=run(job.input,job.controller.signal);
   // Only assimilate actual native promises. A direct result is never treated
   // as a thenable. Keep the asynchronous settlement boundary for both paths.
   let result;
   if(types.isPromise(pending))result=await pending;
   else{await Promise.resolve();result=pending;}
   if(job.phase==='running'){boxes=sanitize(result);status='completed';}
  }catch{/* stable failure event, no unbounded error text */}
  // Recheck cancellation after awaited execution and validation.
  if(job.phase==='cancelling'){status='cancelled';boxes=[];}
  terminal(job,status,boxes);pump();
 }
 function pump(){
  if(pumping||closed)return;pumping=true;
  try{while(active<workers&&queue.length){const job=queue.shift();job.phase='running';active++;void execute(job);}}
  finally{pumping=false;}
 }
 function cancel(ticket){
  const job=jobs.get(ticket);if(!job||job.phase==='cancelling')return false;
  if(job.phase==='queued'){const i=queue.indexOf(job);if(i<0)throw Error('queue invariant');queue.splice(i,1);terminal(job,'cancelled');}
  else{job.phase='cancelling';job.controller.abort();}
  return true;
 }
 return Object.freeze({
  submit(input){
   if(closed||jobs.size+events.length>=capacity||generation>=maxGeneration||!types.isFloat32Array(input))return null;
   const length=getLength.call(input);if(!bounded(length,1,maxElements))return null;
   const bytes=length*4;if(bytes>byteBudget-used)return null;
   // Reject shared/detached buffers and copy using intrinsic typed-array access.
   if(!types.isArrayBuffer(getBuffer.call(input)))return null;
   let owned;try{owned=new Float32Array(input);if(owned.length*4!==bytes)return null;for(const x of owned)if(!Number.isFinite(x)||x<0||x>1)return null;}catch{return null;}
   const ticket=Object.freeze({generation:++generation});
   const job={ticket,bytes,input:owned,phase:'queued',controller:new AbortController()};
   jobs.set(ticket,job);used+=bytes;queue.push(job);pump();return ticket;
  },cancel,
  poll(){return events.shift()??null;},
  close(){if(closed)return;closed=true;for(const ticket of [...jobs.keys()])cancel(ticket);},
  snapshot
 });
}
