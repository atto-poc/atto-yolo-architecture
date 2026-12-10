import assert from 'node:assert/strict';
import {spawnSync} from 'node:child_process';
import {isAbsolute} from 'node:path';
const worker=process.argv[2];
assert(process.argv.length===3&&isAbsolute(worker));
function request(g,bits){const b=Buffer.alloc(40);b.write('AVQ1');b.writeUInt32LE(g,4);b.writeUInt32LE(6,8);bits.forEach((x,i)=>b.writeUInt32LE(x,16+4*i));return b;}
function invoke(b){const p=spawnSync(worker,[],{input:b,timeout:15000,maxBuffer:1024*1024});assert(!p.error&&!p.signal,String(p.error||p.signal));return p;}
let accepted=0,rejected=0;
const edge=[0,1,0x007fffff,0x00800000,0x3e800000,0x3f7fffff,0x3f800000,0x80000000];
for(let i=0;i<edge.length;i++){
  const input=request(i+1,Array.from({length:6},(_,j)=>edge[(i+j)%edge.length]));
  const p=invoke(input);assert.equal(p.status,0,p.stderr.toString());
  assert.equal(p.stderr.length,0,'strict diagnostic gate');
  const expected=Buffer.from(input);expected.write('AVR1');
  assert.deepEqual(p.stdout,expected);accepted++;
}
const valid=request(1,[0,0,0,0,0,0]);
const mod=(offset,value)=>{const b=Buffer.from(valid);b.writeUInt32LE(value,offset);return b;};
for(const b of [valid.subarray(0,39),Buffer.concat([valid,Buffer.alloc(1)]),mod(0,0),mod(4,0),mod(4,0x80000000),mod(8,5),mod(12,1),mod(16,0x7fc00000),mod(20,0x80000001),mod(24,0x3f800001)]){
  const p=invoke(b);assert.equal(p.status,1);assert.equal(p.stdout.length,0);
  assert.equal(p.stderr.toString(),'WORKER_REJECTED\n');rejected++;
}
console.log(JSON.stringify({mode:'official-onnx-reshape-worker',accepted,rejected,trainedModel:false,attoGuest:false}));
