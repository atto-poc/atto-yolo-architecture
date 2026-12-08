// Independent bounded NCHW/OIHW integer reference. Batch=1. No trained model or Atto execution.
export function convChannels(input,h,w,cin,cout,weights,k,stride,pad,bias){
 const bounded=(v,l,u)=>Number.isInteger(v)&&v>=l&&v<=u;
 if(!bounded(h,1,64)||!bounded(w,1,64)||!bounded(cin,1,16)||!bounded(cout,1,16)||!bounded(k,1,7)||!bounded(stride,1,4)||!bounded(pad,0,3))throw RangeError("shape");
 const oh=Math.floor((h+2*pad-k)/stride)+1,ow=Math.floor((w+2*pad-k)/stride)+1;
 if(oh<1||ow<1)throw RangeError("empty output");
 const checked=(a,n,l,u)=>{if(!Array.isArray(a)||a.length!==n)throw RangeError("storage");const copy=Array.from(a);if(copy.length!==n||!copy.every(v=>bounded(v,l,u)))throw RangeError("values");return copy};
 const src=checked(input,cin*h*w,0,255),ker=checked(weights,cout*cin*k*k,-127,127),b=checked(bias,cout,-1000000,1000000);
 const data=new Array(cout*oh*ow);
 for(let o=0;o<cout;o++)for(let y=0;y<oh;y++)for(let x=0;x<ow;x++){
  let sum=b[o];
  for(let c=0;c<cin;c++)for(let ky=0;ky<k;ky++)for(let kx=0;kx<k;kx++){
   const iy=y*stride+ky-pad,ix=x*stride+kx-pad;
   if(iy>=0&&iy<h&&ix>=0&&ix<w)sum+=src[(c*h+iy)*w+ix]*ker[((o*cin+c)*k+ky)*k+kx];
  }
  data[(o*oh+y)*ow+x]=sum;
 }
 return {h:oh,w:ow,channels:cout,data};
}
