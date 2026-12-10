import assert from 'node:assert/strict';
import {createVisionPipeline} from '../reference/host/pipeline.mjs';
const p={width:4,height:4,maxRows:16,classes:2,inputName:'images',outputName:'detections',sha256:'a'.repeat(64)};
const raw={...p,format:'raw-cxcywh-v1',maxAnchors:16,confidence:500000};
const required=(w,h,profile)=>3*w*h+2*12*16+(profile.format?4*6*16:24*16);
const rgb=(w,h)=>Uint8Array.from({length:3*w*h},(_,i)=>(i*31+7)%256);
class Tensor{constructor(type,data,dims){Object.assign(this,{type,data,dims});}}
function response(boxes,format){
 if(format==='raw-cxcywh-v1'){
  const n=boxes.length,a=new Float32Array(6*n);
  for(let i=0;i<n;i++){const b=boxes[i];a[i]=(b.x1+b.x2)/2;a[n+i]=(b.y1+b.y2)/2;a[2*n+i]=b.x2-b.x1;a[3*n+i]=b.y2-b.y1;a[(4+b.cls)*n+i]=b.score/1000000;}
  return {type:'float32',dims:[1,6,n],data:a};
 }
 return {type:'float32',dims:[boxes.length,6],data:new Float32Array(boxes.flatMap(b=>[b.x1,b.y1,b.x2,b.y2,b.score/1000000,b.cls]))};
}
function mock(profile){let boxes=[],calls=0,releases=0,delay=null,reply=null;const session={inputNames:['images'],outputNames:['detections'],async run(feeds,names){calls++;assert.deepEqual(names,['detections']);assert.equal(feeds.images.type,'float32');assert.deepEqual(feeds.images.dims,[1,3,4,4]);assert.equal(feeds.images.data.length,48);if(delay)await delay;return {detections:reply??response(boxes,profile.format)};},async release(){releases++;}};return {session,set(b){boxes=b;},setReply(b){reply=b;},delay(p){delay=p;},get calls(){return calls},get releases(){return releases}};}
// Oracle: enumerate covered model pixels inside independently calculated content.
function oracle(boxes,w,h,t,lim){
 const W=BigInt(w),H=BigInt(h),rw=w>=h?4:Math.max(1,Number(4n*W/H)),rh=w>=h?Math.max(1,Number(4n*H/W)):4,left=(4-rw)>>1,top=(4-rh)>>1;
 const cells=boxes.map(b=>{const s=new Set();for(let y=top;y<top+rh;y++)for(let x=left;x<left+rw;x++)if(x>=b.x1&&x<b.x2&&y>=b.y1&&y<b.y2)s.add(y*4+x);return s});
 const active=new Set(boxes.map((_,i)=>i).filter(i=>cells[i].size)),out=[];
 while(active.size&&out.length<lim){let best=-1;for(const i of active)if(best<0||boxes[i].score>boxes[best].score)best=i;active.delete(best);const s=cells[best];const xs=[...s].map(i=>i%4-left),ys=[...s].map(i=>(i>>2)-top);const floor=(n,k,d)=>Number(BigInt(n)*BigInt(k)/BigInt(d));const ceil=(n,k,d)=>Number((BigInt(n)*BigInt(k)+BigInt(d)-1n)/BigInt(d));out.push({x1:floor(Math.min(...xs),w,rw),x2:ceil(Math.max(...xs)+1,w,rw),y1:floor(Math.min(...ys),h,rh),y2:ceil(Math.max(...ys)+1,h,rh),score:boxes[best].score,cls:boxes[best].cls});for(const i of active){if(boxes[i].cls!==boxes[best].cls)continue;let inter=0n;for(const x of cells[i])if(s.has(x))inter++;const union=BigInt(s.size+cells[i].size)-inter;if(inter*100n>union*BigInt(t))active.delete(i);}}
 return out;
}
let seed=0x36942,comparisons=0,controls=0;
const pick=n=>{seed^=seed<<13;seed^=seed>>>17;seed^=seed<<5;return (seed>>>0)%n;};
const box=(x1,y1,x2,y2,score=1000000,cls=0)=>({x1,y1,x2,y2,score,cls});
for(const profile of [p,raw])for(let w=1;w<=5;w++)for(let h=1;h<=5;h++)for(const lim of [0,1,4,16]){
 const m=mock(profile),pipe=createVisionPipeline(m.session,Tensor,profile,required(w,h,profile),lim);
 for(let k=0;k<16;k++){
  const boxes=Array.from({length:1+pick(16)},()=>{const x=pick(4),y=pick(4);return box(x,y,x+1+pick(4-x),y+1+pick(4-y),[500000,750000,1000000][pick(3)],pick(2));});const t=[0,25,50,75,100][pick(5)];m.set(boxes);assert.deepEqual(await pipe.inferRgb(rgb(w,h),w,h,t),oracle(boxes,w,h,t,lim));comparisons++;
 }
 await pipe.close();assert.equal(m.releases,1);
}
const m=mock(raw);m.set([box(0,0,4,1),box(0,1,4,2,750000)]);const pipe=createVisionPipeline(m.session,Tensor,raw,required(4,1,raw),1);
assert.deepEqual(await pipe.inferRgb(rgb(4,1),4,1),[box(0,0,4,1,750000)]);controls++;
const small=mock(raw),denied=createVisionPipeline(small.session,Tensor,raw,required(4,1,raw)-1,1);await assert.rejects(()=>denied.inferRgb(rgb(4,1),4,1),/budget/);assert.equal(small.calls,0);controls++;
await assert.rejects(()=>pipe.inferRgb(new Uint8Array(11),4,1),RangeError);controls++;
await assert.rejects(()=>pipe.inferRgb(rgb(4,1),4,1,101),RangeError);controls++;
const c=new AbortController();c.abort();const before=m.calls;await assert.rejects(()=>pipe.inferRgb(rgb(4,1),4,1,50,c.signal),/cancelled/);assert.equal(m.calls,before);controls++;
let settle;const pending=new Promise(r=>settle=r);m.delay(pending);const active=new AbortController(),job=pipe.inferRgb(rgb(4,1),4,1,50,active.signal);await assert.rejects(()=>pipe.inferRgb(rgb(4,1),4,1),/unavailable/);controls++;await assert.rejects(()=>pipe.close(),/busy/);controls++;active.abort();settle();await assert.rejects(()=>job,/cancelled/);controls++;m.delay(null);
m.setReply({type:'float32',dims:[1,6,1],data:new Float32Array([.5,.5,1,1,NaN,0])});await assert.rejects(()=>pipe.inferRgb(rgb(4,1),4,1),RangeError);controls++;m.setReply(null);assert.deepEqual(await pipe.inferRgb(rgb(4,1),4,1),[box(0,0,4,1,750000)]);controls++;
await pipe.close();await pipe.close();assert.equal(m.releases,1);controls++;await assert.rejects(()=>pipe.inferRgb(rgb(4,1),4,1),/unavailable/);controls++;
const low=mock(raw);low.set([box(0,1,4,2,250000)]);const lowPipe=createVisionPipeline(low.session,Tensor,raw,required(4,1,raw),1);assert.deepEqual(await lowPipe.inferRgb(rgb(4,1),4,1),[]);controls++;await lowPipe.close();
console.log(JSON.stringify({comparisons,controls,scope:'mock-session RGB-to-source-box pipeline'}));
