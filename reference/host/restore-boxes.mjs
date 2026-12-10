// Proposed host module for YOLO PR #1. No native Atto qualification implied.
// Input/output use half-open integer pixel boxes. Padding-only boxes vanish.
export function restoreBoxes(boxes,g){
 if(!g||![g.w,g.h,g.tw,g.th,g.rw,g.rh].every(x=>Number.isInteger(x)&&x>=1&&x<=2048)||!Number.isInteger(g.left)||!Number.isInteger(g.top)||g.rw>g.tw||g.rh>g.th||g.left!==Math.floor((g.tw-g.rw)/2)||g.top!==Math.floor((g.th-g.rh)/2))throw new RangeError('geometry');
 const fit=g.tw*g.h<=g.th*g.w;
 if(g.rw!==(fit?g.tw:Math.max(1,Math.floor(g.w*g.th/g.h)))||g.rh!==(fit?Math.max(1,Math.floor(g.h*g.tw/g.w)):g.th))throw new RangeError('geometry provenance');
 if(!Array.isArray(boxes)||boxes.length>256)throw new RangeError('box count');
 const out=[];
 for(const b of boxes){
  if(!b||![b.x1,b.y1,b.x2,b.y2].every(Number.isInteger)||b.x1<0||b.y1<0||b.x2>g.tw||b.y2>g.th||b.x1>=b.x2||b.y1>=b.y2||!Number.isInteger(b.cls)||b.cls<0||b.cls>65535||!Number.isInteger(b.score)||b.score<0||b.score>1000000)throw new RangeError('box');
  const l=Math.max(b.x1,g.left)-g.left,r=Math.min(b.x2,g.left+g.rw)-g.left;
  const t=Math.max(b.y1,g.top)-g.top,d=Math.min(b.y2,g.top+g.rh)-g.top;
  if(l>=r||t>=d)continue;
  // Numerators <= 2048^2; ceil via integer numerator + denominator - 1.
  out.push(Object.freeze({x1:Math.floor(l*g.w/g.rw),y1:Math.floor(t*g.h/g.rh),x2:Math.floor((r*g.w+g.rw-1)/g.rw),y2:Math.floor((d*g.h+g.rh-1)/g.rh),cls:b.cls,score:b.score}));
 }
 return Object.freeze(out);
}
