import {types} from 'node:util';
// Bounded integer-pixel class-aware NMS; returns original indices.
export function nms(boxes,threshold,limit=256){
 if(types.isProxy(boxes)||!Array.isArray(boxes)||Object.getPrototypeOf(boxes)!==Array.prototype||!Number.isInteger(threshold)||threshold<0||threshold>100||!Number.isInteger(limit)||limit<0||limit>256)throw RangeError('NMS configuration');
 const length=Object.getOwnPropertyDescriptor(boxes,'length').value;
 if(length>1024)throw RangeError('NMS configuration');
 const candidates=[];
 for(let i=0;i<length;i++){
  const entry=Object.getOwnPropertyDescriptor(boxes,String(i));
  if(!entry||!Object.hasOwn(entry,'value'))throw RangeError('invalid detection entry');
  const b=entry.value;
  if(!b||typeof b!=='object'||types.isProxy(b))throw RangeError('invalid detection');
  const proto=Object.getPrototypeOf(b);
  if(proto!==Object.prototype&&proto!==null)throw RangeError('invalid detection prototype');
  const values=[];
  for(const k of ['x1','y1','x2','y2','score','cls']){
   const d=Object.getOwnPropertyDescriptor(b,k);
   if(!d||!Object.hasOwn(d,'value'))throw RangeError('invalid detection field');
   values.push(d.value);
  }
  const [x1,y1,x2,y2,score,cls]=values;
  if(!Number.isInteger(cls)||cls<0||cls>65535||!Number.isInteger(score)||score<0||score>1000000||![x1,y1,x2,y2].every(x=>Number.isInteger(x)&&x>=0&&x<=2048)||x1>=x2||y1>=y2)throw RangeError('invalid detection');
  candidates.push({x1,y1,x2,y2,score,cls,i,area:(x2-x1)*(y2-y1)});
 }
 candidates.sort((a,b)=>b.score-a.score||a.i-b.i);const out=[];
 for(const b of candidates){if(out.length===limit)break;let suppressed=false;for(const a of out){if(a.cls!==b.cls)continue;const overlap=Math.max(0,Math.min(a.x2,b.x2)-Math.max(a.x1,b.x1))*Math.max(0,Math.min(a.y2,b.y2)-Math.max(a.y1,b.y1));if(overlap*100>(a.area+b.area-overlap)*threshold){suppressed=true;break;}}if(!suppressed)out.push(b);}
 return out.map(b=>b.i);
}
