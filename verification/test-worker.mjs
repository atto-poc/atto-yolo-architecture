import assert from 'node:assert/strict';
import {setTimeout as sleep} from 'node:timers/promises';
import {createNativeFixtureAdapter,encodeRequest,decodeReply} from '../reference/host/native-fixture-adapter.mjs';
import {createInferenceSupervisor} from '../reference/host/inference-supervisor.mjs';
const fixture=s=>new Float32Array([0,0,1,1,s,0]);
let controls=0, cases=0;const receipts=[];
const run=createNativeFixtureAdapter({onReceipt:r=>receipts.push(r)});
for(const s of [0,.125,.25,.5,.75,.875,1]){assert.deepEqual(await run(fixture(s)),[{x1:0,y1:0,x2:1,y2:1,score:s*1e6,cls:0}]);cases++;}
await assert.rejects(()=>createNativeFixtureAdapter({worker:process.env.ATTO_FIXTURE_DIAGNOSTIC_CONTROL})(fixture(.5)),/controller failed/);controls++;
const cancelled=new AbortController();cancelled.abort();await assert.rejects(()=>run(fixture(.5),cancelled.signal),/cancelled/);controls++;
const valid=encodeRequest(1,fixture(.5));valid.write('AVR1');
for(const f of [()=>decodeReply(valid,2),()=>decodeReply(valid.subarray(0,39),1),()=>decodeReply(Buffer.concat([valid,Buffer.alloc(1)]),1),()=>{let b=Buffer.from(valid);b.writeUInt32LE(1,12);decodeReply(b,1)},()=>{let b=Buffer.from(valid);b.writeFloatLE(NaN,16);decodeReply(b,1)},()=>encodeRequest(0,fixture(.5)),()=>encodeRequest(1,new Float32Array(5))]){assert.throws(f,RangeError);controls++;}
const s=createInferenceSupervisor({capacity:3,workers:1,byteBudget:72,maxElements:6,run});
const a=s.submit(fixture(.25)),b=s.submit(fixture(.5)),c=s.submit(fixture(.75));assert(a&&b&&c);assert.equal(s.submit(fixture(1)),null);controls++;
assert(s.cancel(a));assert.equal(s.snapshot().used,72);assert.equal(s.poll(),null);controls++;
assert(s.cancel(b));assert.equal(s.poll().status,'cancelled');controls++;
let results=[];const deadline=Date.now()+15000;while(results.length<2&&Date.now()<deadline){let e=s.poll();if(e)results.push(e);else await sleep(5);}
assert.equal(results.length,2);assert.equal(results[0].ticket,a);assert.equal(results[0].status,'cancelled');assert.equal(results[1].ticket,c);assert.equal(results[1].status,'completed');assert.equal(results[1].boxes[0].score,750000);assert.equal(s.snapshot().used,0);controls++;cases++;
assert(receipts.every(r=>r.returncode===0&&!r.timeout&&r.stderr_bytes===0&&r.duplicate_schema_lines===0));
console.log(JSON.stringify({native_verified_outputs:cases, additional_native_cancelled_request:1, strict_diagnostics_rejection:1, controls, receipts}));
