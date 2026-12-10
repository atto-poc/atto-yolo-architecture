import {geometry,preprocess} from './preprocess.mjs';
import {makeAdapter,validateProfile} from './inference-contract.mjs';
import {nms} from './nms.mjs';
import {restoreBoxes} from './restore-boxes.mjs';
import {isCancelled} from './input.mjs';
// Model/session and realm intrinsics are trusted. Serialized single-frame host reference.
export function createVisionPipeline(session,Tensor,profile,byteBudget,limit=256){
 const p=validateProfile(profile);
 if(!Number.isInteger(byteBudget)||byteBudget<1||byteBudget>2147483647||!Number.isInteger(limit)||limit<0||limit>256)throw RangeError('pipeline configuration');
 const outputBytes=p.format==='raw-cxcywh-v1'?4*(4+p.classes)*p.maxAnchors:24*p.maxRows;
 let active=null,closed=false;
 const adapter=makeAdapter(session,Tensor,p,(boxes,threshold)=>{
  if(active===null)throw Error('pipeline invariant');
  const g=active,clipped=[],indices=[];
  // Padding-only candidates must not consume the final detection limit.
  // Suppress on the content-clipped model pixel rectangles, before rescaling.
  for(let i=0;i<boxes.length;i++){
   const b=boxes[i],x1=Math.max(b.x1,g.left),x2=Math.min(b.x2,g.left+g.rw),y1=Math.max(b.y1,g.top),y2=Math.min(b.y2,g.top+g.rh);
   if(x1<x2&&y1<y2){clipped.push({x1,y1,x2,y2,score:b.score,cls:b.cls});indices.push(i);}
  }
  return nms(clipped,threshold,limit).map(i=>indices[i]);
 });
 return Object.freeze({
  async inferRgb(rgb,w,h,threshold=50,signal){
   if(closed||active!==null)throw Error('pipeline unavailable');
   if(!Number.isInteger(threshold)||threshold<0||threshold>100)throw RangeError('threshold');
   if(isCancelled(signal))throw Error('cancelled');
   const g=geometry(w,h,p.width,p.height);
   // RGB, preprocessing tensor, adapter defensive copy and maximum declared
   // output. This is a logical payload budget, not an allocator/RSS guarantee.
   const required=g.rgbBytes+2*g.tensorBytes+outputBytes;
   if(required>byteBudget)throw RangeError('pipeline payload budget');
   active=g;
   try{
    const {tensor}=preprocess(rgb,w,h,p.width,p.height,byteBudget);
    const boxes=await adapter.infer(tensor,threshold,signal);
    if(isCancelled(signal))throw Error('cancelled');
    return restoreBoxes(boxes,g);
   }finally{active=null;}
  },
  async close(){if(active!==null)throw Error('pipeline busy');if(closed)return;closed=true;await adapter.close();}
 });
}
