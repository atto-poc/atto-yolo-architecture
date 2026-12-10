import {buildSupervisor} from '../reference/host/frame-supervisor.mjs';
import {nms} from '../reference/host/nms.mjs';
function testReference(buildSupervisor,nms){
 const check=(x,m)=>{if(!x)throw Error(m)};let steps=0,controls=0,nmsCases=0;
 // Differential histories against independent immutable logical slots and integer sum.
 for(let cap=1;cap<=3;cap++)for(let workers=1;workers<=cap;workers++)for(let budget=1;budget<=5;budget++)for(let seed=1;seed<=64;seed++){
 let rnd=seed;const next=()=>{rnd=(Math.imul(rnd,1664525)+1013904223)>>>0;return rnd;};const sup=buildSupervisor(cap,workers,budget,undefined,5),model=Array.from({length:cap},()=>({phase:0,generation:0,bytes:0})),tickets=[];
 for(let k=0;k<100;k++){const op=next()%5,n=next()%4+1,t=tickets.length?tickets[next()%tickets.length]:null;let expect=false,got;const used=model.reduce((a,b)=>a+b.bytes,0),active=model.filter(s=>s.phase>=2).length;
 if(op===0){let i=model.findIndex(s=>s.phase===0&&s.generation<5);expect=i>=0&&used+n<=budget;got=sup.admit(n);check(Boolean(got)===expect,"admit");if(expect){const s=model[i];s.phase=1;s.generation++;s.bytes=n;check(got.slot===i&&got.generation===s.generation,"ticket");tickets.push(got);}}
 else {const s=t?model[t.slot]:null;const valid=s&&s.generation===t.generation&&s.phase!==0;if(op===1){expect=!!valid&&s.phase===1&&active<workers;got=sup.dispatch(t);if(expect)s.phase=2;}
 if(op===2){expect=!!valid&&(s.phase===1||s.phase===2);got=sup.cancel(t);if(expect){if(s.phase===1){s.phase=0;s.bytes=0;}else s.phase=3;}}
 if(op===3){expect=!!valid&&s.phase===2;got=sup.finish(t);if(expect){s.phase=0;s.bytes=0;}}
 if(op===4){expect=!!valid&&s.phase===3;got=sup.ack(t);if(expect){s.phase=0;s.bytes=0;}}check(got===expect,"transition");}
 const snap=sup.snapshot();check(JSON.stringify(snap.slots)===JSON.stringify(model),"refinement");check(snap.used===model.reduce((a,b)=>a+b.bytes,0)&&snap.active===model.filter(s=>s.phase>=2).length,"counters");steps++;
 }
 }
 let sup=buildSupervisor(1,1,4);let t=sup.admit(4);check(sup.dispatch(t)&&sup.write(t,3,255)&&sup.read(t,3)===255,"buffer");controls++;check(!sup.write(t,4,1)&&sup.read(t,-1)===null,"bounds");controls++;check(!sup.finish({...t}),"forged identity");controls++;check(!buildSupervisor(1,1,4).finish(t),"incarnation");controls++;check(sup.cancel(t)&&!sup.finish(t)&&!sup.write(t,0,1)&&sup.snapshot().used===4&&sup.ack(t),"cancel fence");controls++;let u=sup.admit(2);check(!sup.cancel(t)&&u.generation===2,"stale");controls++;
 let bad=buildSupervisor(1,1,4,()=>{throw Error("OOM")});check(bad.admit(2)===null&&bad.snapshot().used===0&&bad.snapshot().slots[0].generation===1,"allocation rollback");controls++;
 let reentrant;reentrant=buildSupervisor(1,1,4,n=>{check(reentrant.admit(1)===null,"reentrant");return new Uint8Array(n)});check(reentrant.admit(3)!==null,"reentry");controls++;
 // Independent rational comparison and stable selection on a small exhaustive 1D box grid.
 const pool=[];for(let x=0;x<3;x++)for(let y=x+1;y<=3;y++)for(let cls=0;cls<2;cls++)pool.push({x1:x,y1:0,x2:y,y2:1,cls,score:100});
 for(const a of pool)for(const b of pool)for(const c of pool)for(const threshold of [0,25,50,100]){const boxes=[a,b,c],keep=[];for(let i=0;i<3;i++){const x=boxes[i];if(!keep.some(j=>{const y=boxes[j];const intersection=Math.max(0,Math.min(x.x2,y.x2)-Math.max(x.x1,y.x1));return x.cls===y.cls&&BigInt(intersection)*100n>BigInt((x.x2-x.x1)+(y.x2-y.x1)-intersection)*BigInt(threshold)}))keep.push(i);}check(JSON.stringify(nms(boxes,threshold))===JSON.stringify(keep),"NMS differential");nmsCases++;}
 check(JSON.stringify(nms([{...pool[0],score:1},{...pool[0],score:2}],0))==="[1]","score order");controls++;check(nms([pool[0]],0,0).length===0,"zero limit");controls++;try{nms([{...pool[0],x2:NaN}],50);throw Error("accepted malformed")}catch(e){check(e instanceof RangeError,"malformed");controls++;}
 return {steps,nmsCases,controls};
}
console.log(JSON.stringify(testReference(buildSupervisor,nms)));
