import {requantize,pool2,up2,concatChannels} from '../reference/host/neck-ops.mjs';
function verify(requantize,pool2,up2,concatChannels){
 const check=(x,m)=>{if(!x)throw Error(m)},eq=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
 let quant=0,layouts=0,pool=0,up=0,fusion=0,invalid=0;
 for(const x of [-2147483648,-2147483647,...Array.from({length:513},(_,i)=>i-256),2147483646,2147483647])for(const m of [0,1,2,3,127,255,32768,65535])for(const s of [0,1,2,3,7,8,15,16,30,31])for(const z of [-128,-1,0,1,127]){
 let p=BigInt(x)*BigInt(m),d=1n<<BigInt(s),abs=p<0n?-p:p;
 let q=(abs*2n+d)/(2n*d);if(p<0n)q=-q;q+=BigInt(z);
 let want=Number(q< -128n?-128n:q>127n?127n:q);
 check(requantize(x,m,s,z)===want,"requantize");quant++;
 }
 for(let c=1;c<=4;c++)for(let h=2;h<=9;h++)for(let w=2;w<=9;w++){
 const a={c,h,w,data:Array.from({length:c*h*w},(_,i)=>(i*97+h*13+w)%256-128)},p=pool2(a),u=up2(a);
 for(let z=0;z<c;z++)for(let y=0;y<p.h;y++)for(let x=0;x<p.w;x++){let v=-128;for(let dy=0;dy<2;dy++)for(let dx=0;dx<2;dx++)v=Math.max(v,a.data[z*h*w+(y*2+dy)*w+x*2+dx]);check(p.data[z*p.h*p.w+y*p.w+x]===v,"pool");pool++}
 const want=Array(u.data.length);for(let z=0;z<c;z++)for(let y=0;y<h;y++)for(let x=0;x<w;x++)for(let dy=0;dy<2;dy++)for(let dx=0;dx<2;dx++)want[z*u.h*u.w+(y*2+dy)*u.w+x*2+dx]=a.data[z*h*w+y*w+x];
 check(eq(u.data,want)&&eq(pool2(u),a),"upsample scatter and roundtrip");up+=want.length;
 const f=concatChannels(a,a);check(f.c===2*c&&f.h===h&&f.w===w&&eq(f.data,[...a.data,...a.data]),"concat");fusion+=f.data.length;layouts++;
 }
 const good={c:1,h:2,w:2,data:[-128,-2,5,127]};
 const cases=[()=>requantize(2147483648,1,0),()=>requantize(1,-1,0),()=>requantize(1,1,32),()=>requantize(1,1,0,128),()=>pool2({c:1,h:1,w:1,data:[0]}),()=>up2({c:1,h:33,w:1,data:Array(33).fill(1)}),()=>pool2({...good,data:Array(4)}),()=>pool2({...good,data:[0,0,0,128]}),()=>concatChannels(good,{c:1,h:1,w:1,data:[0]}),()=>concatChannels({c:16,h:1,w:1,data:Array(16).fill(1)},{c:1,h:1,w:1,data:[0]})];
 for(const f of cases){let ok=false;try{f()}catch(e){ok=e instanceof RangeError}check(ok,"negative");invalid++}
 return {quant,layouts,pool,up,fusion,invalid};
}
console.log(JSON.stringify(verify(requantize,pool2,up2,concatChannels)));

const adversarial=[-128,0,1,127];
adversarial[Symbol.iterator]=()=>{throw Error('unexpected iterator invocation')};
if(pool2({c:1,h:2,w:2,data:adversarial}).data[0]!==127)throw Error('indexed copy');
console.log('indexed-copy-control: PASS');
