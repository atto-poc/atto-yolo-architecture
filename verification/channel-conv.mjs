import {convChannels} from '../reference/host/channel-conv.mjs';
function verifyChannels(convChannels){
 const check=(p,m)=>{if(!p)throw Error(m)};
 let configs=0,cells=0,invalid=0,offsets=0;
 for(let h=1;h<=4;h++)for(let w=1;w<=4;w++)for(let ci=1;ci<=3;ci++)for(let co=1;co<=3;co++)for(let k=1;k<=3;k++)for(let s=1;s<=2;s++)for(let p=0;p<=1;p++){
  const oh=Math.floor((h+2*p-k)/s)+1,ow=Math.floor((w+2*p-k)/s)+1;if(oh<1||ow<1)continue;
  const a=Array.from({length:ci*h*w},(_,i)=>(i*71+h*13+w)%256),b=Array.from({length:co*ci*k*k},(_,i)=>(i*29+k)%255-127),bias=Array.from({length:co},(_,i)=>i*123-101);
  const want=Array.from({length:co*oh*ow},(_,i)=>BigInt(bias[Math.floor(i/(oh*ow))]));
  for(let c=0;c<ci;c++)for(let y=0;y<h;y++)for(let x=0;x<w;x++)for(let o=0;o<co;o++)for(let ky=0;ky<k;ky++)for(let kx=0;kx<k;kx++){
   const dy=(y+p-ky)/s,dx=(x+p-kx)/s;
   if(Number.isInteger(dy)&&Number.isInteger(dx)&&dy>=0&&dy<oh&&dx>=0&&dx<ow)want[o*oh*ow+dy*ow+dx]+=BigInt(a[c*h*w+y*w+x])*BigInt(b[o*ci*k*k+c*k*k+ky*k+kx]);
  }
  const got=convChannels(a,h,w,ci,co,b,k,s,p,bias);check(got.h===oh&&got.w===ow&&got.channels===co&&got.data.length===want.length&&got.data.every((v,i)=>BigInt(v)===want[i]),"multi-channel differential");configs++;cells+=want.length;
 }
 for(let c=1;c<=8;c++)for(let h=1;h<=8;h++)for(let w=1;w<=8;w++){const seen=new Set();for(let z=0;z<c;z++)for(let y=0;y<h;y++)for(let x=0;x<w;x++){const i=(z*h+y)*w+x;check(i>=0&&i<c*h*w&&!seen.has(i),"offset");seen.add(i);offsets++}check(seen.size===c*h*w,"coverage")}
 const controls=[()=>convChannels([],1,1,1,1,[1],1,1,0,[0]),()=>convChannels([1],1,1,1,1,[128],1,1,0,[0]),()=>convChannels([1],1,1,1,1,[1],1,1,0,[]),()=>convChannels([1],1,1,17,1,[1],1,1,0,[0]),()=>convChannels(Array(1),1,1,1,1,[1],1,1,0,[0]),()=>convChannels([1],1,1,1,1,[1],1,0,0,[0]),()=>convChannels([1],1,1,1,1,[1],1,1,0,[1000001])];
 for(const f of controls){let ok=false;try{f()}catch(e){ok=e instanceof RangeError}check(ok,"invalid accepted");invalid++}
 const extremes=16*49*255*127+1000000;
 for(const sign of [-1,1])check(convChannels(Array(784).fill(255),7,7,16,1,Array(784).fill(sign*127),7,1,0,[sign*1000000]).data[0]===sign*extremes,"extreme");
 return {configs,cells,offsets,invalid,extremes:2,maxAccumulator:extremes};
}
console.log(JSON.stringify(verifyChannels(convChannels)));
