import {decodeRaw} from '../reference/host/raw-yolo.mjs';
function verifyRaw(decodeRaw){
 const check=(v,m)=>{if(!v)throw Error(m)};let cases=0,controls=0,accepted=0;
 const p={width:4,height:3,classes:2,maxAnchors:16384,confidence:500000};
 const floor2=x=>Number(x>=0n?x/2n:(x-1n)/2n),ceil2=x=>-floor2(-x);
 for(const x of [-2,-1,0,1,2,3,4,5,6])for(const y of [-1,0,1,2,3,4])for(const w of [1,2,3,4,5])for(const h of [1,2,3,4,5])for(const s of [0,.25,.5,.75,1])for(const q of [0,.25,.5,.75,1]){
 const a=decodeRaw(new Float32Array([x,y,w,h,s,q]),[1,6,1],p);
 const L=BigInt(2*x-w)>0n?BigInt(2*x-w):0n,R=BigInt(2*x+w)<8n?BigInt(2*x+w):8n,T=BigInt(2*y-h)>0n?BigInt(2*y-h):0n,B=BigInt(2*y+h)<6n?BigInt(2*y+h):6n;
 const exp=Math.max(s,q)>=.5&&L<R&&T<B;
 check(a.length===Number(exp),"admission");
 if(exp){const v=a[0];check(v.x1===floor2(L)&&v.x2===ceil2(R)&&v.y1===floor2(T)&&v.y2===ceil2(B)&&v.score===Math.max(s,q)*1000000&&v.cls===Number(q>s),"oracle");accepted++}
 cases++;
 }
 const reject=f=>{let ok=false;try{f()}catch(e){ok=e instanceof RangeError}check(ok,"reject");controls++};
 for(const v of [NaN,Infinity,-1,2])reject(()=>decodeRaw(new Float32Array([2,2,1,1,.9,v]),[1,6,1],p));
 for(const w of [0,-1,4097,NaN])reject(()=>decodeRaw(new Float32Array([2,2,w,1,.9,.1]),[1,6,1],p));
 reject(()=>decodeRaw(new Float32Array(6),[1,1,6],p));
 reject(()=>decodeRaw(new Float32Array(6),[1,6,2],p));
 const data=new Float32Array(6*1025);for(let i=0;i<1025;i++){data[i]=2;data[1025+i]=2;data[2050+i]=1;data[3075+i]=1;data[4100+i]=1;}
 reject(()=>decodeRaw(data,[1,6,1025],p));
 const mixed=new Float32Array([2,3,2,1,1,1,1,1,.75,.25,.25,.75]);const out=decodeRaw(mixed,[1,6,2],p);check(out.length===2&&out[0].cls===0&&out[1].cls===1,"channel-first order");controls++;
 return {cases,accepted,controls};
}
console.log(JSON.stringify(verifyRaw(decodeRaw)));
