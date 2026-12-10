import assert from 'node:assert/strict';
import {requireOwnedView,isCancelled} from '../reference/host/input.mjs';
let cases=0,controls=0,hooks=0;
for(let n=1;n<=256;n++)for(const [kind,T] of [['rgb',Uint8Array],['tensor',Float32Array]]){
 const a=new T(n+3).subarray(1,n+1);assert.equal(requireOwnedView(a,n,kind),a);cases++;
 assert.throws(()=>requireOwnedView(a,n+1,kind),RangeError);cases++;
 assert.throws(()=>requireOwnedView(new T(new SharedArrayBuffer(n*T.BYTES_PER_ELEMENT)),n,kind),RangeError);cases++;
 const b=new T(n);structuredClone(b.buffer,{transfer:[b.buffer]});assert.throws(()=>requireOwnedView(b,n,kind),RangeError);cases++;
}
const trap=()=>{hooks++;throw Error('hook');};
const a=new Uint8Array(3);Object.defineProperties(a,{length:{get:trap},buffer:{get:trap},byteLength:{get:trap}});assert.equal(requireOwnedView(a,3,'rgb'),a);controls++;
for(const x of [new Proxy(a,{get:trap}),Object.create(Uint8Array.prototype),new Int8Array(3),new Float32Array(3)]){assert.throws(()=>requireOwnedView(x,3,'rgb'),RangeError);controls++;}
const c=new AbortController();Object.defineProperty(c.signal,'aborted',{get:trap});assert.equal(isCancelled(c.signal),false);c.abort();assert.equal(isCancelled(c.signal),true);controls+=2;
for(const s of [{get aborted(){return trap()}},new Proxy(c.signal,{get:trap}),true]){assert.throws(()=>isCancelled(s),RangeError);controls++;}
assert.equal(isCancelled(undefined),false);assert.equal(isCancelled(null),false);controls+=2;
const evil=new AbortController();const prior=Object.getOwnPropertyDescriptors(evil.signal);evil.abort();const key=Object.getOwnPropertySymbols(prior).find(k=>prior[k].value===false&&Object.getOwnPropertyDescriptor(evil.signal,k).value===true);assert.ok(key);Object.defineProperty(evil.signal,key,{get:trap});assert.throws(()=>isCancelled(evil.signal),RangeError);controls++;
assert.equal(hooks,0);console.log(JSON.stringify({cases,controls,hooks}));
