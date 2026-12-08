import {convChannels} from './channel-conv.mjs';
import {requantize,pool2,up2,concatChannels} from './neck-ops.mjs';
import {nms} from './nms.mjs';
// Fixed synthetic two-class graph; not trained YOLO or native Atto execution.
export function infer(image,limit=16){
 if(!Array.isArray(image)||image.length!==16||!Number.isInteger(limit)||limit<0||limit>16)throw RangeError("graph input");
 const pixels=new Array(16);
 for(let i=0;i<16;i++){const v=image[i];if(!Object.prototype.hasOwnProperty.call(image,i)||(v!==0&&v!==1))throw RangeError("binary pixel");pixels[i]=v;}
 const local=convChannels(pixels,4,4,1,2,[1,-1],1,1,0,[0,1]);
 const fine={c:2,h:4,w:4,data:local.data.map(v=>requantize(v,1,0))};
 const coarse=pool2(fine),expanded=up2(coarse),fused=concatChannels(fine,expanded);
 // This fixed profile is nonnegative after requantization, as required by unsigned conv input.
 const head=convChannels(fused.data,4,4,4,2,[4,0,2,0,0,4,0,2],1,1,0,[0,0]);
 const candidates=[];
 for(let cls=0;cls<2;cls++)for(let y=0;y<4;y++)for(let x=0;x<4;x++){
  const score=head.data[cls*16+y*4+x];
  if(score>=6)candidates.push({x1:x,y1:y,x2:Math.min(x+2,4),y2:Math.min(y+2,4),cls,score});
 }
 return nms(candidates,20,limit).map(i=>candidates[i]);
}
