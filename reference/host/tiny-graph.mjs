// Independent fixed-weight integer host reference; not Atto execution or a trained YOLO model.
export function conv2d(input,h,w,kernel,k,stride,pad,bias=0){
 const between=(x,a,b)=>Number.isInteger(x)&&x>=a&&x<=b;
 if(!between(h,1,64)||!between(w,1,64)||!between(k,1,7)||!between(stride,1,4)||!between(pad,0,3)||!between(bias,-1000000,1000000))throw RangeError("shape");
 if(!Array.isArray(input)||input.length!==h*w||!Array.isArray(kernel)||kernel.length!==k*k)throw RangeError("storage");
 const pixels=Array.from(input),weights=Array.from(kernel);
 if(!pixels.every(x=>between(x,0,255))||!weights.every(x=>between(x,-127,127)))throw RangeError("value");
 const oh=Math.floor((h+2*pad-k)/stride)+1,ow=Math.floor((w+2*pad-k)/stride)+1;
 if(oh<=0||ow<=0)throw RangeError("empty convolution");
 const out=new Array(oh*ow);
 for(let y=0;y<oh;y++)for(let x=0;x<ow;x++){
  let sum=bias;
  for(let ky=0;ky<k;ky++)for(let kx=0;kx<k;kx++){
   const iy=y*stride+ky-pad,ix=x*stride+kx-pad;
   if(iy>=0&&iy<h&&ix>=0&&ix<w)sum+=pixels[iy*w+ix]*weights[ky*k+kx];
  }
  out[y*ow+x]=sum;
 }
 return {h:oh,w:ow,data:out};
}
export function detectTiny(image){
 if(!Array.isArray(image)||image.length!==16)throw RangeError("binary 4x4 image");
 const pixels=Array.from(image);
 if(!pixels.every(x=>x===0||x===1))throw RangeError("binary pixel");
 const local=conv2d(pixels,4,4,[1,1,1,1],2,2,0).data;
 const coarse=local.reduce((a,b)=>a+b,0);
 const fused=local.map(n=>n*16+coarse);
 const boxes=[];
 for(let i=0;i<4;i++)if(local[i]>=3){const x=(i%2)*2,y=Math.floor(i/2)*2;boxes.push({x1:x,y1:y,x2:x+2,y2:y+2,cls:0,score:fused[i]});}
 return {local,coarse,fused,boxes};
}
