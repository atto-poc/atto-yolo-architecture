import {ownData} from './checked-input.mjs';
// Bounded integer-pixel class-aware NMS; returns original indices.
export function nms(boxes,threshold,limit=256){
 if(!Array.isArray(boxes)||boxes.length>1024||!Number.isInteger(threshold)||threshold<0||threshold>100||!Number.isInteger(limit)||limit<0||limit>256)throw RangeError("NMS configuration");
 const candidates=new Array(boxes.length);
 for(let i=0;i<candidates.length;i++){
  const b=ownData(boxes,i);
  if(!b||typeof b!=="object")throw RangeError("invalid detection");
  const cls=ownData(b,"cls"),score=ownData(b,"score"),x1=ownData(b,"x1"),y1=ownData(b,"y1"),x2=ownData(b,"x2"),y2=ownData(b,"y2");
  if(!Number.isInteger(cls)||cls<0||cls>65535||!Number.isInteger(score)||score<0||score>1000000||![x1,y1,x2,y2].every(x=>Number.isInteger(x)&&x>=0&&x<=2048)||x1>=x2||y1>=y2)throw RangeError("invalid detection");
  candidates[i]={cls,score,x1,y1,x2,y2,i,area:(x2-x1)*(y2-y1)};
 }
 candidates.sort((a,b)=>b.score-a.score||a.i-b.i);const out=[];
 for(const b of candidates){if(out.length===limit)break;let suppressed=false;for(const a of out){if(a.cls!==b.cls)continue;const overlap=Math.max(0,Math.min(a.x2,b.x2)-Math.max(a.x1,b.x1))*Math.max(0,Math.min(a.y2,b.y2)-Math.max(a.y1,b.y1));if(overlap*100>(a.area+b.area-overlap)*threshold){suppressed=true;break;}}if(!suppressed)out.push(b);}
 return out.map(b=>b.i);
}
