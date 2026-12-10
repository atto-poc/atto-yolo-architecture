import {geometry,preprocess} from '../reference/host/preprocess.mjs';
function verify(geometry,preprocess){
 const check=(ok,msg)=>{if(!ok)throw Error(msg)};let shapes=0,pixels=0,cases=0,controls=0;
 const dims=[1,2,3,4,7,15,31,127,1023,2047,2048];
 for(const w of dims)for(const h of dims)for(const tw of dims)for(const th of dims){
 const g=geometry(w,h,tw,th);const W=BigInt(w),H=BigInt(h),X=BigInt(tw),Y=BigInt(th);
 const fit=X*H<=Y*W;const rw=fit?tw:Math.max(1,Number(W*Y/H)),rh=fit?Math.max(1,Number(H*X/W)):th;
 check(g.rw===rw&&g.rh===rh&&g.left>=0&&g.top>=0&&g.left+rw<=tw&&g.top+rh<=th,"geometry");
 check(g.rgbBytes+g.tensorBytes<=62914560,"bytes");shapes++;
 }
 for(let w=1;w<=7;w++)for(let h=1;h<=7;h++)for(let tw=1;tw<=7;tw++)for(let th=1;th<=7;th++){
 const rgb=Uint8Array.from({length:3*w*h},(_,i)=>(i*31+7)%256);const {tensor,geometry:g}=preprocess(rgb,w,h,tw,th,3*w*h+12*tw*th);
 for(let c=0;c<3;c++)for(let y=0;y<th;y++)for(let x=0;x<tw;x++){
 const inside=x>=g.left&&x<g.left+g.rw&&y>=g.top&&y<g.top+g.rh;
 let expected=114;if(inside){let xx=Number(BigInt(x-g.left)*BigInt(w)/BigInt(g.rw));let yy=Number(BigInt(y-g.top)*BigInt(h)/BigInt(g.rh));expected=rgb[3*(yy*w+xx)+c];}
 check(tensor[c*tw*th+y*tw+x]===Math.fround(expected/255),"pixel");pixels++;
 }cases++;
 }
 for(const f of [()=>geometry(0,1,1,1),()=>geometry(2049,1,1,1),()=>geometry(NaN,1,1,1),()=>preprocess(new Uint8Array(2),1,1,1,1,15),()=>preprocess(new Uint8Array(3),1,1,1,1,14),()=>preprocess(new Uint8Array(3),1,1,1,1,Infinity)]){let ok=false;try{f()}catch(e){ok=e instanceof RangeError}check(ok,"rejection");controls++}
 return {shapes,cases,pixels,controls};
}
console.log(JSON.stringify(verify(geometry,preprocess)));
