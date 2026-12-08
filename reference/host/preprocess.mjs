// Bounded RGB8 -> planar float32; deterministic floor nearest-neighbor, no model-specific claim.
export function geometry(w,h,tw,th){
 if(![w,h,tw,th].every(n=>Number.isInteger(n)&&n>=1&&n<=2048))throw RangeError("dimensions");
 let rw,rh;
 if(tw*h<=th*w){rw=tw;rh=Math.max(1,Math.floor(h*tw/w));}
 else{rh=th;rw=Math.max(1,Math.floor(w*th/h));}
 return Object.freeze({w,h,tw,th,rw,rh,left:Math.floor((tw-rw)/2),top:Math.floor((th-rh)/2),rgbBytes:3*w*h,tensorBytes:12*tw*th});
}
export function preprocess(rgb,w,h,tw,th,budget){
 const g=geometry(w,h,tw,th);
 if(!(rgb instanceof Uint8Array)||rgb.byteLength!==g.rgbBytes)throw RangeError("RGB extent");
 if(!Number.isInteger(budget)||budget<g.rgbBytes||budget>2147483647||g.tensorBytes>budget-g.rgbBytes)throw RangeError("byte budget");
 const plane=tw*th,out=new Float32Array(3*plane);out.fill(Math.fround(114/255));
 for(let y=0;y<g.rh;y++)for(let x=0;x<g.rw;x++){
 const sy=Math.floor(y*h/g.rh),sx=Math.floor(x*w/g.rw),src=3*(sy*w+sx),dst=(y+g.top)*tw+x+g.left;
 for(let c=0;c<3;c++)out[c*plane+dst]=rgb[src+c]/255;
 }
 return {tensor:out,geometry:g};
}
