// Bounded integer-pixel class-aware NMS; returns original indices.
export function nms(boxes,threshold,limit=256){
 if(!Array.isArray(boxes)||boxes.length>1024||!Number.isInteger(threshold)||threshold<0||threshold>100||!Number.isInteger(limit)||limit<0||limit>256)throw RangeError("NMS configuration");
 const candidates=boxes.map((b,i)=>{if(!b||!Number.isInteger(b.cls)||b.cls<0||b.cls>65535||!Number.isInteger(b.score)||b.score<0||b.score>1000000||![b.x1,b.y1,b.x2,b.y2].every(x=>Number.isInteger(x)&&x>=0&&x<=2048)||b.x1>=b.x2||b.y1>=b.y2)throw RangeError("invalid detection");return {...b,i,area:(b.x2-b.x1)*(b.y2-b.y1)};});
 candidates.sort((a,b)=>b.score-a.score||a.i-b.i);const out=[];
 for(const b of candidates){if(out.length===limit)break;let suppressed=false;for(const a of out){if(a.cls!==b.cls)continue;const overlap=Math.max(0,Math.min(a.x2,b.x2)-Math.max(a.x1,b.x1))*Math.max(0,Math.min(a.y2,b.y2)-Math.max(a.y1,b.y1));if(overlap*100>(a.area+b.area-overlap)*threshold){suppressed=true;break;}}if(!suppressed)out.push(b);}
 return out.map(b=>b.i);
}
