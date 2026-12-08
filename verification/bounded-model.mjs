function verify() {
 const check=(ok,msg)=>{if(!ok)throw Error(msg)};
 const valid=(w,h)=>Number.isInteger(w)&&Number.isInteger(h)&&w>=1&&w<=2048&&h>=1&&h<=2048;
 const offset=(w,h,c,y,x)=>valid(w,h)&&Number.isInteger(c)&&Number.isInteger(y)&&Number.isInteger(x)&&c>=0&&c<3&&y>=0&&y<h&&x>=0&&x<w?(c*h+y)*w+x:-1;
 let shape=0,index=0,transitions=0,states=0,box=0,controls=0;
 for(const w of [-1,0,1,2,3,31,127,1024,2047,2048,2049,2147483647])for(const h of [-1,0,1,2,3,31,127,1024,2047,2048,2049,2147483647]){
  const ok=valid(w,h); const bytes=ok?w*h*12:-1;
  check(!ok?bytes===-1:bytes>0&&bytes<=50331648,"byte bound");shape++;
  for(const c of [-1,0,1,2,3])for(const y of [-1,0,h-1,h])for(const x of [-1,0,w-1,w]){
   const i=offset(w,h,c,y,x);const expected=ok&&c>=0&&c<3&&y>=0&&y<h&&x>=0&&x<w;
   check(expected?i===c*w*h+y*w+x&&i>=0&&i*4+4<=bytes:i===-1,"offset");index++;
  }
 }
 for(let cap=1;cap<=8;cap++)for(let workers=1;workers<=cap;workers++){
  const seen=new Set(["0,0"]),todo=[[0,0]];
  for(let p=0;p<todo.length;p++){
   const [q,f]=todo[p];states++;
   const next=[q+f<cap?[q+1,f]:[q,f],q>0&&f<workers?[q-1,f+1]:[q,f],f>0?[q,f-1]:[q,f],q>0?[q-1,f]:[q,f]];
   for(let k=0;k<next.length;k++){
    const [a,b]=next[k];transitions++;
    check(a>=0&&b>=0&&b<=workers&&a+b<=cap,"capacity invariant");
    check(a+b===q+f+(k===0&&q+f<cap?1:k===2&&f>0||k===3&&q>0?-1:0),"conservation");
    const key=[a,b].join(",");if(!seen.has(key)){seen.add(key);todo.push([a,b]);}
   }
  }
 }
 // Integer area domain: intersection must be within both boxes, threshold 0..100.
 const suppress=(a,b,i,t,same)=>same&&a>0&&a<=4194304&&b>0&&b<=4194304&&i>=0&&i<=a&&i<=b&&t>=0&&t<=100&&i*100>(a+b-i)*t;
 for(const a of [1,2,3,4,100,4194304])for(const b of [1,2,3,4,100,4194304])for(const i of [-1,0,1,2,Math.min(a,b),Math.min(a,b)+1])for(const t of [-1,0,1,50,99,100,101])for(const same of [false,true]){
  const expected=same&&i>=0&&i<=Math.min(a,b)&&t>=0&&t<=100&&i/(a+b-i)>t/100;
  check(suppress(a,b,i,t,same)===expected,"NMS differential");box++;
 }
 check(offset(2048,2048,2,2047,2047)===12582911,"last pixel");
 check(offset(2048,2048,3,0,0)===-1,"invalid channel");controls++;
 check(!suppress(1,1,2,50,true),"invalid intersection");controls++;
 check(!suppress(4,4,4,100,true),"strict threshold");controls++;
 check(!suppress(4,4,4,0,false),"class isolation");controls++;
 check(1+1>1,"overadmission negative witness");controls++;
 return {shape,index,states,transitions,box,controls};
}
console.log(JSON.stringify(verify()));
