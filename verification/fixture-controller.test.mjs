import assert from 'node:assert/strict';
import {spawnSync} from 'node:child_process';
import {join,isAbsolute} from 'node:path';
const [controller,worker,controls]=process.argv.slice(2);
assert(process.argv.length===5&&[controller,worker,controls].every(isAbsolute));
function request(g,bits){const b=Buffer.alloc(40);b.write('AVQ1');b.writeUInt32LE(g,4);b.writeUInt32LE(6,8);bits.forEach((x,i)=>b.writeUInt32LE(x,16+4*i));return b;}
function invoke(w,b,wall=10000){const p=spawnSync(controller,[w,String(wall)],{input:b,timeout:15000,maxBuffer:1024*1024});assert(!p.error&&!p.signal,String(p.error||p.signal));return p;}
function good(w,b){const p=invoke(w,b);assert.equal(p.status,0,p.stderr.toString());const expected=Buffer.from(b);expected.write('AVR1');assert.deepEqual(p.stdout,expected);assert.deepEqual(JSON.parse(p.stderr.toString()),{returncode:0,timeout:false,stderr_bytes:0,duplicate_schema_lines:0,stderr_sha256:'e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855'});}
function bad(w,b,wall=10000){const p=invoke(w,b,wall);assert.equal(p.status,1);assert.equal(p.stdout.length,0);assert.equal(p.stderr.toString(),'CONTROLLER_REJECTED\n');}
let accepted=0,rejected=0;
const edges=[0,1,0x007fffff,0x00800000,0x3e800000,0x3f7fffff,0x3f800000,0x80000000];
for(let j=0;j<edges.length;j++){good(worker,request(j+1,Array.from({length:6},(_,i)=>edges[(i+j)%edges.length])));accepted++;}
const valid=request(1,[0,0,0,0,0,0]);
good(join(controls,'control-0'),valid);
for(let mode=1;mode<=7;mode++){bad(join(controls,'control-'+mode),valid,mode===1?100:10000);rejected++;}
bad(join(controls,'does-not-exist'),valid);rejected++;
bad(worker,valid.subarray(0,39));rejected++;
bad(worker,Buffer.concat([valid,Buffer.alloc(1)]));rejected++;
console.log(JSON.stringify({mode:'bounded-trusted-fixture-controller',realWorkerAccepted:accepted,hostControlAccepted:1,rejected,productionSandbox:false}));
