import {buildSupervisor} from '../reference/host/frame-supervisor.mjs';
import assert from 'node:assert/strict';
let checks=0;
const check=(v)=>{assert.ok(v);checks++};
for(let n=1;n<=64;n++){
 const supplied=new Uint8Array(n).fill(7);
 const s=buildSupervisor(2,2,n*2,()=>supplied);
 const a=s.admit(n),b=s.admit(n);check(a&&b&&s.dispatch(a)&&s.dispatch(b));
 check(s.write(a,n-1,123));check(s.read(b,n-1)===7);
 supplied.fill(42);check(s.read(a,n-1)===123);check(s.read(b,n-1)===7);
 // Original allocator backing store can be detached without revoking either ticket.
 structuredClone(supplied.buffer,{transfer:[supplied.buffer]});
 check(s.write(b,0,55));check(s.read(b,0)===55);
 check(s.finish(a)&&s.finish(b)&&s.snapshot().used===0);
}
let getters=0;
const forged={get slot(){getters++;throw Error("foreign ticket accessed")}};
const s=buildSupervisor(1,1,8);
const t=s.admit(4);check(s.dispatch(t));check(s.write(forged,0,1)===false);
check(s.read(forged,0)===null);check(s.cancel(forged)===false);check(getters===0);
check(s.finish(t));
const shared=buildSupervisor(1,1,8,n=>new Uint8Array(new SharedArrayBuffer(n)));
check(shared.admit(4)===null);check(shared.snapshot().used===0);check(shared.snapshot().slots[0].generation===1);
const spoof=buildSupervisor(1,1,8,n=>Object.create(Uint8Array.prototype,{byteLength:{value:n}}));
check(spoof.admit(4)===null);
const wrong=buildSupervisor(1,1,8,n=>new Uint8ClampedArray(n));
check(wrong.admit(4)===null);
let inside;
inside=buildSupervisor(1,1,8,n=>{
 check(inside.snapshot().used===0&&inside.snapshot().slots[0].phase===0);
 check(inside.admit(1)===null);return new Uint8Array(n);
});
check(inside.admit(4)!==null);
let fail;
fail=buildSupervisor(1,1,8,n=>{check(fail.snapshot().used===0);throw Error("allocation failure")});
check(fail.admit(4)===null);check(fail.snapshot().slots[0].generation===1&&fail.snapshot().used===0);
console.log(JSON.stringify({sizes:64,checks,getters}));
