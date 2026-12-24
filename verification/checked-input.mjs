import {convChannels} from '../reference/host/channel-conv.mjs';
import {conv2d,detectTiny} from '../reference/host/tiny-graph.mjs';
import {nms} from '../reference/host/nms.mjs';
import {pool2,up2,concatChannels} from '../reference/host/neck-ops.mjs';
import {infer} from '../reference/host/integrated-graph.mjs';
function test(api){
 const {convChannels,conv2d,detectTiny,nms,pool2,up2,concatChannels,infer}=api;
 let rejected=0,accepted=0,reads=0;
 const check=(v,m)=>{if(!v)throw Error(m)};
 const eq=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
 const reject=(f,m)=>{let ok=false;try{f()}catch(e){ok=e instanceof RangeError}check(ok,m);rejected++};
 const getter=(v,key,val)=>Object.defineProperty(v,key,{enumerable:true,get(){reads++;return val}});
 const iter=(a)=>{a[Symbol.iterator]=function*(){throw Error("iterator invoked")};return a};
 const b={cls:0,score:10,x1:0,y1:0,x2:2,y2:2};
 const c=(x,w=[2],bias=[0])=>convChannels(x,1,1,1,1,w,1,1,0,bias);
 for(const f of [a=>c(a),a=>c([3],a),a=>c([3],[2],a),a=>conv2d(a,1,1,[2],1,1,0),a=>conv2d([3],1,1,a,1,1,0),a=>up2({c:1,h:1,w:1,data:a})]){
  reject(()=>f(Array(1)),"hole");
  const inherited=Array(1);Object.setPrototypeOf(inherited,Object.assign(Object.create(Array.prototype),{0:1}));reject(()=>f(inherited),"inherited index");
  reject(()=>f(getter([0],0,1)),"accessor");
  check(eq(f(iter([1])),f([1])),"iterator override");accepted++;
 }
 for(const f of [detectTiny,infer]){
  const a=Array(16).fill(1);delete a[4];reject(()=>f(a),"image hole");
  reject(()=>f(getter(Array(16).fill(1),0,1)),"image accessor");
  check(eq(f(iter(Array(16).fill(1))),f(Array(16).fill(1))),"image iterator");accepted++;
 }
 reject(()=>nms(Array(1),50),"NMS hole");
 reject(()=>nms([Object.create(b)],50),"NMS inherited field");
 reject(()=>nms(getter([b],0,b),50),"NMS array getter");
 for(const k of Object.keys(b))reject(()=>nms([getter({...b},k,b[k])],50),"NMS field getter "+k);
 const extra=getter({...b},"unrelated",1);check(eq(nms([extra],50),[0]),"ignore unrelated property");accepted++;
 const a=[b];a.map=()=>[];check(eq(nms(a,50),[0]),"map override");accepted++;
 reject(()=>pool2(getter({c:1,h:2,w:2,data:[1,2,3,4]},"data",[1,2,3,4])),"tensor field getter");
 reject(()=>concatChannels(Object.create({c:1,h:1,w:1,data:[1]}),{c:1,h:1,w:1,data:[1]}),"tensor inherited field");
 check(reads===0,"getter invoked");
 // Validate before applying output limit, including limit zero.
 reject(()=>nms([b,{...b,x2:-1}],50,0),"invalid candidate at zero limit");
 return {rejected,accepted,gettersInvoked:reads};
}
console.log(JSON.stringify(test({convChannels,conv2d,detectTiny,nms,pool2,up2,concatChannels,infer})));
