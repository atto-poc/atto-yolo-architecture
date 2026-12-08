import {conv2d,detectTiny} from '../reference/host/tiny-graph.mjs';
function verifyGraph(conv2d,detectTiny){
 const check=(v,m)=>{if(!v)throw Error(m)},eq=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
 let images=0,outputs=0,kernels=0,rejections=0;
 for(let bits=0;bits<65536;bits++){
  const image=Array.from({length:16},(_,i)=>(bits>>>i)&1),counts=[0,0,0,0];
  for(let i=0;i<16;i++)if(bits&(1<<i))counts[Math.floor(i/8)*2+Math.floor((i%4)/2)]++;
  const global=counts.reduce((a,b)=>a+b,0),expect=[];
  for(let i=0;i<4;i++)if(counts[i]>=3)expect.push({x1:(i%2)*2,y1:(i>>1)*2,x2:(i%2)*2+2,y2:(i>>1)*2+2,cls:0,score:counts[i]*16+global});
  const actual=detectTiny(image);
  check(eq(actual.local,counts)&&actual.coarse===global&&eq(actual.fused,counts.map(x=>x*16+global))&&eq(actual.boxes,expect),"graph mismatch");images++;outputs+=actual.boxes.length;
 }
 for(let h=1;h<=6;h++)for(let w=1;w<=6;w++)for(let k=1;k<=4;k++)for(let stride=1;stride<=3;stride++)for(let pad=0;pad<=2;pad++){
  const oh=Math.floor((h+2*pad-k)/stride)+1,ow=Math.floor((w+2*pad-k)/stride)+1;
  if(oh<=0||ow<=0)continue;
  const pixels=Array.from({length:h*w},(_,i)=>(i*79+h*17+w)%256),weights=Array.from({length:k*k},(_,i)=>(i*13+k)%255-127);
  const expected=Array.from({length:oh*ow},()=>-123);
  // Independent scatter implementation instead of output-centered gather.
  for(let iy=0;iy<h;iy++)for(let ix=0;ix<w;ix++)for(let ky=0;ky<k;ky++)for(let kx=0;kx<k;kx++){
   const oy=(iy+pad-ky)/stride,ox=(ix+pad-kx)/stride;
   if(Number.isInteger(oy)&&Number.isInteger(ox)&&oy>=0&&oy<oh&&ox>=0&&ox<ow)expected[oy*ow+ox]+=pixels[iy*w+ix]*weights[ky*k+kx];
  }
  check(eq(conv2d(pixels,h,w,weights,k,stride,pad,-123),{h:oh,w:ow,data:expected}),"convolution mismatch");kernels++;
 }
 const bad=[()=>detectTiny(Array(16)),()=>detectTiny(Array(16).fill(2)),()=>detectTiny([]),()=>conv2d([1],1,1,[1],1,0,0),()=>conv2d([1],1,1,[1],1,1,-1),()=>conv2d([NaN],1,1,[1],1,1,0),()=>conv2d([1],1,1,[128],1,1,0),()=>conv2d([1],1,1,Array(49).fill(1),7,1,0),()=>conv2d([1],65,1,[1],1,1,0),()=>conv2d([1],1,1,[1],1,1,0,1000001)];
 for(const f of bad){let rejected=false;try{f()}catch(e){rejected=e instanceof RangeError}check(rejected,"invalid accepted");rejections++}
 check(conv2d(Array(49).fill(255),7,7,Array(49).fill(127),7,1,0,1000000).data[0]===2586865,"maximum accumulation");
 check(conv2d(Array(49).fill(255),7,7,Array(49).fill(-127),7,1,0,-1000000).data[0]===-2586865,"minimum accumulation");
 return {images,outputs,kernels,rejections,extremeControls:2};
}
console.log(JSON.stringify(verifyGraph(conv2d,detectTiny)));
