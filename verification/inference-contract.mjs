import {validateProfile,decodeRows,makeAdapter} from '../reference/host/inference-contract.mjs';
async function verify(validateProfile,decodeRows,makeAdapter){
 const assert=(x,m)=>{if(!x)throw Error(m)};let rows=0,controls=0;const p=validateProfile({width:4,height:3,maxRows:3,classes:2,inputName:"images",outputName:"detections",sha256:"a".repeat(64)});
 for(const x1 of [-1,0,1,3,4,NaN])for(const y1 of [-1,0,1,2,3])for(const x2 of [0,1,3,4,5])for(const y2 of [0,1,2,3,4])for(const score of [-1,0,.5,1,2,NaN])for(const cls of [-1,0,1,2,.5]){
 const a=new Float32Array([x1,y1,x2,y2,score,cls]);const expected=Number.isFinite(x1)&&x1>=0&&y1>=0&&x2<=4&&y2<=3&&x1<x2&&y1<y2&&Number.isFinite(score)&&score>=0&&score<=1&&Number.isInteger(cls)&&cls>=0&&cls<2;
 let accepted=false;try{decodeRows(a,1,p);accepted=true}catch(e){assert(e instanceof RangeError,"row error")}assert(accepted===expected,"row validation");rows++;
 }
 const rejects=async(f)=>{let ok=false;try{await f()}catch{ok=true}assert(ok,"expected rejection");controls++};
 class Tensor{constructor(type,data,dims){Object.assign(this,{type,data,dims});}}
 let release=0,resolveRun,last,started=0;
 const session={inputNames:["images"],outputNames:["detections"],run(feeds){started++;last=feeds.images;return new Promise(r=>{resolveRun=r})},async release(){release++}};
 const adapter=makeAdapter(session,Tensor,p,boxes=>boxes.map((_,i)=>i));const input=new Float32Array(36);
 await rejects(()=>adapter.infer(new Float32Array(35)));await rejects(()=>adapter.infer(input,101));input[0]=NaN;await rejects(()=>adapter.infer(input));input[0]=0;
 await rejects(()=>adapter.infer(new Float32Array(new SharedArrayBuffer(144))));
 let hooks=0;await rejects(()=>adapter.infer(input,50,{get aborted(){hooks++;throw Error('hook')}}));assert(hooks===0,'signal getter');
 const controller=new AbortController();const job=adapter.infer(input,50,controller.signal);input[0]=1;assert(last.data[0]===0,"ownership copy");controls++;
 await rejects(()=>adapter.infer(input));await rejects(()=>adapter.close());controller.abort();resolveRun({detections:{type:"float32",dims:[1,6],data:new Float32Array([0,0,1,1,1,0])}});await rejects(()=>job);
 const job2=adapter.infer(input);resolveRun({detections:{type:"float32",dims:[4,6],data:new Float32Array(24)}});await rejects(()=>job2);
 const job3=adapter.infer(input);resolveRun({detections:{type:"float32",dims:[1,6],data:new Float32Array([0,0,1,1,.5,1])}});const result=await job3;assert(result.length===1&&result[0].score===500000&&result[0].cls===1,"success");controls++;
 await adapter.close();await adapter.close();assert(release===1&&started===3,"release once");controls++;await rejects(()=>adapter.infer(input));
 return {rows,controls};
}
console.log(JSON.stringify(await verify(validateProfile,decodeRows,makeAdapter)));
