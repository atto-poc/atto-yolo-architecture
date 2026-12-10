import {requireOutputView,readOutputShape} from './output.mjs';
// Explicit bounded channel-first YOLO-style decoded-head profile, no automatic format detection.
export function decodeRaw(data,dims,p){
 const {width,height,classes,maxAnchors,confidence}=p;
 if(![width,height].every(x=>Number.isInteger(x)&&x>=1&&x<=2048)||!Number.isInteger(classes)||classes<1||classes>256||!Number.isInteger(maxAnchors)||maxAnchors<1||maxAnchors>16384||!Number.isInteger(confidence)||confidence<0||confidence>1000000)throw RangeError("raw profile");
 const shape=readOutputShape(dims,3);
 if(shape[0]!==1||shape[1]!==4+classes||shape[2]<1||shape[2]>maxAnchors)throw RangeError("raw extent");
 requireOutputView(data,(4+classes)*shape[2]);
 const n=shape[2],boxes=[];
 for(let i=0;i<n;i++){
 const cx=data[i],cy=data[n+i],w=data[2*n+i],h=data[3*n+i];
 if(![cx,cy,w,h].every(Number.isFinite)||Math.abs(cx)>4096||Math.abs(cy)>4096||w<=0||h<=0||w>4096||h>4096)throw RangeError("raw geometry");
 let score=-1,cls=0;
 for(let c=0;c<classes;c++){const v=data[(4+c)*n+i];if(!Number.isFinite(v)||v<0||v>1)throw RangeError("raw probability");if(v>score){score=v;cls=c}}
 const q=Math.round(score*1000000);
 if(q<confidence)continue;
 const l=Math.max(0,cx-w/2),r=Math.min(width,cx+w/2),top=Math.max(0,cy-h/2),bottom=Math.min(height,cy+h/2);
 if(l>=r||top>=bottom)continue;
 if(boxes.length===1024)throw RangeError("candidate cap exceeded");
 boxes.push({x1:Math.floor(l),y1:Math.floor(top),x2:Math.ceil(r),y2:Math.ceil(bottom),score:q,cls});
 }
 return boxes;
}
