// Local fixed-profile synthetic adapter. Trusted controller and executable only.
import {spawn} from 'node:child_process';
import {types} from 'node:util';
import {isCancelled} from './input.mjs';
import {isAbsolute} from 'node:path';
const emptyDigest='e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855';
function verifyReceipt(text){
 const r=JSON.parse(text);
 if(!r||Object.getPrototypeOf(r)!==Object.prototype||Object.keys(r).length!==5||r.returncode!==0||r.timeout!==false||r.stderr_bytes!==0||r.duplicate_schema_lines!==0||r.stderr_sha256!==emptyDigest)throw Error('controller receipt');
 return Object.freeze(r);
}
const cap=4096;
const typedArrayPrototype=Object.getPrototypeOf(Uint8Array.prototype);
const getLength=Object.getOwnPropertyDescriptor(typedArrayPrototype,'length').get;
const getBuffer=Object.getOwnPropertyDescriptor(typedArrayPrototype,'buffer').get;
const validGeneration=g=>Number.isInteger(g)&&g>=1&&g<=2147483647;
export function encodeRequest(g,input){
 if(!validGeneration(g)||!types.isFloat32Array(input)||getLength.call(input)!==6||!types.isArrayBuffer(getBuffer.call(input)))throw RangeError('request');
 const owned=new Float32Array(input);
 const b=Buffer.alloc(40);b.write('AVQ1');b.writeUInt32LE(g,4);b.writeUInt32LE(6,8);
 for(let i=0;i<6;i++){if(!Number.isFinite(owned[i])||owned[i]<0||owned[i]>1)throw RangeError('domain');b.writeFloatLE(owned[i],16+4*i);}
 return b;
}
export function decodeReplyData(b,g){
 if(!validGeneration(g)||types.isProxy(b)||!types.isUint8Array(b)||!Buffer.isBuffer(b)||getLength.call(b)!==40||!types.isArrayBuffer(getBuffer.call(b)))throw RangeError('reply');
 // Copy from internal typed-array storage, avoiding overridden Buffer methods.
 const bytes=Buffer.from(new Uint8Array(b));
 if(bytes.readUInt32LE(0)!==0x31525641||bytes.readUInt32LE(4)!==g||bytes.readUInt32LE(8)!==6||bytes.readUInt32LE(12)!==0)throw RangeError('reply');
 const a=Array.from({length:6},(_,i)=>bytes.readFloatLE(16+4*i));
 if(!a.every(x=>Number.isFinite(x)&&x>=0&&x<=1))throw RangeError('reply domain');
 const [x1,y1,x2,y2,score,cls]=a;
 if(![x1,y1,x2,y2,cls].every(Number.isInteger)||x1>=x2||y1>=y2||cls!==0)throw RangeError('fixture detection');
 return new Float32Array(a);
}
export function decodeReply(b,g){
 const [x1,y1,x2,y2,score,cls]=decodeReplyData(b,g);
 return [{x1,y1,x2,y2,score:Math.round(score*1e6),cls}];
}
export function createNativeFixtureTransport({controller=process.env.ATTO_FIXTURE_CONTROLLER,worker=process.env.ATTO_FIXTURE_WORKER,allowKnownDiagnostics=false,onReceipt=()=>{},maxInFlight=1}={}){
 if(!Number.isInteger(maxInFlight)||maxInFlight<1||maxInFlight>64||typeof onReceipt!=='function'||allowKnownDiagnostics!==false||typeof controller!=='string'||!isAbsolute(controller)||typeof worker!=='string'||!isAbsolute(worker))throw RangeError('transport configuration');
 let generation=0,active=0;
 return async function run(input,signal){
  if(active>=maxInFlight)throw Error('transport capacity');
  if(isCancelled(signal))throw Error('cancelled');
  if(generation===2147483647)throw Error('generation exhausted');
  const g=++generation,b=encodeRequest(g,input);
  active++;
  try{
  const result=await new Promise((resolve,reject)=>{
   const p=spawn(controller,[worker],{stdio:['pipe','pipe','pipe'],env:{PATH:'/usr/bin:/bin',LANG:'C.UTF-8'}});
   let stdout=[],stderr=[],outBytes=0,errBytes=0,overflow=false,error=null;
   p.on('error',e=>{error=e;});p.stdin.on('error',e=>{error=e;});
   p.stdout.on('data',v=>{outBytes+=v.length;if(outBytes<=40)stdout.push(v);else overflow=true;});
   p.stderr.on('data',v=>{errBytes+=v.length;if(errBytes<=cap)stderr.push(v);else overflow=true;});
   // Never release on abort: trusted controller retires its group and exits first.
   p.on('close',(code,sig)=>{if(error||overflow||code!==0||sig)reject(Error('controller failed'));else resolve({bytes:Buffer.concat(stdout),receipt:Buffer.concat(stderr).toString('utf8')});});
   p.stdin.end(b);
  });
  if(isCancelled(signal))throw Error('cancelled');
  const data=decodeReplyData(result.bytes,g);onReceipt(verifyReceipt(result.receipt));
  if(isCancelled(signal))throw Error('cancelled');
  return data;
  }finally{active--;}
 };
}

export function createNativeFixtureAdapter(options){
 const transport=createNativeFixtureTransport(options);
 return async (input,signal)=>{const [x1,y1,x2,y2,score,cls]=await transport(input,signal);return [{x1,y1,x2,y2,score:Math.round(score*1e6),cls}];};
}
