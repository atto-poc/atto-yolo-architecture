import {ownData,checkedArray} from './checked-input.mjs';
// Independent int8 host reference; no native compiler or model accuracy claim.
function checkedMap(t){
 const int=(v,a,b)=>Number.isInteger(v)&&v>=a&&v<=b;
 if(!t||typeof t!=="object")throw RangeError("tensor shape");
 const c=ownData(t,"c"),h=ownData(t,"h"),w=ownData(t,"w"),raw=ownData(t,"data");
 if(!int(c,1,16)||!int(h,1,64)||!int(w,1,64)||!Array.isArray(raw)||raw.length!==c*h*w)throw RangeError("tensor shape");
 const data=checkedArray(raw,c*h*w,v=>int(v,-128,127));
 return {c,h,w,data};
}
export function requantize(x,m,shift,z=0){
 if(!Number.isInteger(x)||x< -2147483648||x>2147483647||!Number.isInteger(m)||m<0||m>65535||!Number.isInteger(shift)||shift<0||shift>31||!Number.isInteger(z)||z< -128||z>127)throw RangeError("quantization");
 const p=x*m,d=2**shift,mag=Math.abs(p),q=Math.floor(mag/d),rem=mag-q*d;
 const rounded=(p<0?-1:1)*(q+(rem*2>=d?1:0));
 return Math.max(-128,Math.min(127,rounded+z));
}
export function pool2(t){
 const a=checkedMap(t),h=Math.floor(a.h/2),w=Math.floor(a.w/2);
 if(h===0||w===0)throw RangeError("empty output");
 const data=[];
 for(let c=0;c<a.c;c++)for(let y=0;y<h;y++)for(let x=0;x<w;x++){
 const i=(c*a.h+2*y)*a.w+2*x;data.push(Math.max(a.data[i],a.data[i+1],a.data[i+a.w],a.data[i+a.w+1]));
 }return {c:a.c,h,w,data};
}
export function up2(t){
 const a=checkedMap(t),h=a.h*2,w=a.w*2;if(h>64||w>64)throw RangeError("output shape");
 const data=[];for(let c=0;c<a.c;c++)for(let y=0;y<h;y++)for(let x=0;x<w;x++)data.push(a.data[(c*a.h+Math.floor(y/2))*a.w+Math.floor(x/2)]);
 return {c:a.c,h,w,data};
}
export function concatChannels(left,right){
 const a=checkedMap(left),b=checkedMap(right);if(a.h!==b.h||a.w!==b.w||a.c+b.c>16)throw RangeError("fusion shape");
 return {c:a.c+b.c,h:a.h,w:a.w,data:a.data.concat(b.data)};
}
