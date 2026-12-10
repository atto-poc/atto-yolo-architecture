import assert from 'node:assert/strict';
import {createNativeFixturePipeline,fixtureProfile} from '../reference/host/native-fixture-pipeline.mjs';
import {encodeRequest,decodeReply,decodeReplyData} from '../reference/host/native-fixture-adapter.mjs';
const receipts=[];let native=0,controls=0,wire=0;
const budget=(w,h)=>w*h*3+2*24+24;
// For an exact 2:1 source aspect ratio, nearest neighbor picks (0,0) and (w/2,0).
// Planar tensor becomes [0,0,1,1,s/255,0]. Reshape is the actual native graph.
const rgb=(w,h,s)=>{const a=new Uint8Array(3*w*h).fill(137);a.set([0,255,s],0);a.set([0,255,0],3*(w/2));return a;};
const expected=(w,h,s)=>[{x1:0,y1:0,x2:w/2,y2:h,score:Math.round(Math.fround(s/255)*1e6),cls:0}];
const mk=(w,h,options={})=>createNativeFixturePipeline({byteBudget:budget(w,h),onReceipt:r=>receipts.push(r),...options});
for(const w of [2,4,8,16]){const h=w/2,p=mk(w,h);for(const s of [0,1,17,64,127,128,254,255]){assert.deepEqual(await p.inferRgb(rgb(w,h,s),w,h),expected(w,h,s));native++;}await p.close();}
// The raw reply must preserve every Float32 bit (including subnormal scores),
// before decoded-row score quantization. Test all byte-normalized values too.
for(const s of [...Array.from({length:256},(_,i)=>Math.fround(i/255)),2**-149,2**-126,-0]){
 const frame=encodeRequest(1,new Float32Array([0,0,1,1,s,0]));frame.write('AVR1');const data=decodeReplyData(frame,1);assert.equal(Object.is(data[4],s),true);assert.equal(decodeReply(frame,1)[0].score,Math.round(s*1e6));wire++;
}
const p=mk(4,2);const initial=receipts.length;
const src=rgb(4,2,64),job=p.inferRgb(src,4,2);src.fill(0);assert.deepEqual(await job,expected(4,2,64));native++;controls++;
const c=new AbortController();c.abort();await assert.rejects(()=>p.inferRgb(rgb(4,2,64),4,2,50,c.signal),/cancelled/);assert.equal(receipts.length,initial+1);controls++;
const active=new AbortController(),pending=p.inferRgb(rgb(4,2,127),4,2,50,active.signal);active.abort();await assert.rejects(()=>p.inferRgb(rgb(4,2,128),4,2),/unavailable/);controls++;await assert.rejects(()=>p.close(),/busy/);controls++;await assert.rejects(()=>pending,/cancelled/);assert.equal(receipts.length,initial+2);controls++;
assert.deepEqual(await p.inferRgb(rgb(4,2,255),4,2),expected(4,2,255));native++;controls++;
const bad=rgb(4,2,128);bad[0]=255;await assert.rejects(()=>p.inferRgb(bad,4,2),RangeError);controls++;
assert.deepEqual(await p.inferRgb(rgb(4,2,0),4,2),expected(4,2,0));native++;controls++;
await p.close();await p.close();await assert.rejects(()=>p.inferRgb(rgb(4,2,1),4,2),/unavailable/);controls++;
const strict=mk(2,1,{worker:process.env.ATTO_FIXTURE_DIAGNOSTIC_CONTROL});await assert.rejects(()=>strict.inferRgb(rgb(2,1,128),2,1),/controller failed/);await strict.close();controls++;
const under=mk(2,1,{byteBudget:budget(2,1)-1});let previous=receipts.length;await assert.rejects(()=>under.inferRgb(rgb(2,1,128),2,1),/budget/);assert.equal(receipts.length,previous);await under.close();controls++;
const zero=mk(2,1,{limit:0});assert.deepEqual(await zero.inferRgb(rgb(2,1,128),2,1),[]);await zero.close();controls++;
assert.equal(receipts.length,native+2);assert(receipts.every(r=>r.returncode===0&&!r.timeout&&r.stderr_bytes===0&&r.duplicate_schema_lines===0&&r.stderr_sha256==='e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855'));
console.log(JSON.stringify({native_source_box_matches:native,native_successful_worker_receipts:receipts.length,additional_native_cancelled:1,additional_native_invalid_geometry:1,additional_native_zero_limit:1,strict_diagnostics_rejection:1,wire_float32_roundtrips:wire,controls,fixtureSha256:fixtureProfile.sha256,diagnosticSha256:receipts[0].stderr_sha256,diagnosticsPerSession:receipts[0].duplicate_schema_lines}));
