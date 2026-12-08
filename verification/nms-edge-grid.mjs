import {nms} from '../reference/host/nms.mjs';
let comparisons=0;const coords=[0,1,1023,1024,2047,2048],rects=[];
for(const x1 of coords)for(const x2 of coords)if(x2>x1)for(const y1 of coords)for(const y2 of coords)if(y2>y1)rects.push({x1,x2,y1,y2,cls:0,score:5});
for(const a of rects)for(const b of rects)for(const t of [0,1,20,50,99,100]){
 const i=BigInt(Math.max(0,Math.min(a.x2,b.x2)-Math.max(a.x1,b.x1)))*BigInt(Math.max(0,Math.min(a.y2,b.y2)-Math.max(a.y1,b.y1)));
 const ar=x=>BigInt(x.x2-x.x1)*BigInt(x.y2-x.y1);
 const keep=i*100n>(ar(a)+ar(b)-i)*BigInt(t)?[0]:[0,1];
 if(JSON.stringify(nms([a,b],t))!==JSON.stringify(keep))throw Error("NMS edge failure");
 comparisons++;
}
console.log(JSON.stringify({rectangles:rects.length,comparisons}));
