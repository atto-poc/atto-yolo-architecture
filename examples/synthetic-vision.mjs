// Synthetic RGB fixture and hand-authored candidate boxes, NOT neural inference.
import {preprocess} from '../reference/host/preprocess.mjs';
import {nms} from '../reference/host/nms.mjs';
const rgb=Uint8Array.from({length:24},(_,i)=>i*10);
const {tensor,geometry}=preprocess(rgb,4,2,8,8,24+12*64);
const boxes=[{x1:1,y1:1,x2:4,y2:3,cls:0,score:900000},{x1:1,y1:1,x2:4,y2:3,cls:0,score:800000},{x1:1,y1:1,x2:4,y2:3,cls:1,score:700000}];
console.log(JSON.stringify({kind:"SYNTHETIC_NOT_INFERENCE",frame:1,geometry,tensorElements:tensor.length,selected:nms(boxes,50).map(i=>boxes[i])}));
