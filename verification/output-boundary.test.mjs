import assert from 'node:assert/strict';
import {decodeRows,makeAdapter,validateProfile} from '../reference/host/inference-contract.mjs';
import {decodeRaw} from '../reference/host/raw-yolo.mjs';
import {preprocess} from '../reference/host/preprocess.mjs';
import {requireOutputView,readOutputShape} from '../reference/host/output.mjs';
const p=validateProfile({width:4,height:3,maxRows:1024,classes:2,inputName:'images',outputName:'detections',sha256:'a'.repeat(64)});
const raw={width:4,height:3,classes:2,maxAnchors:16384,confidence:500000};
const row=[0,0,1,1,.5,0],expected={x1:0,y1:0,x2:1,y2:1,score:500000,cls:0};
let cases=0,controls=0,hooks=0;
for(let n=0;n<=1024;n++){
 const data=new Float32Array(n*6+6).subarray(6);for(let i=0;i<n;i++)data.set(row,i*6);
 assert.deepEqual(decodeRows(data,n,p),Array(n).fill(expected));cases++;
 const shared=new Float32Array(new SharedArrayBuffer(n*24));assert.throws(()=>decodeRows(shared,n,p),RangeError);cases++;
 const detached=new Float32Array(n*6);structuredClone(detached.buffer,{transfer:[detached.buffer]});assert.throws(()=>decodeRows(detached,0,p),RangeError);cases++;
 const rab=new Float32Array(new ArrayBuffer(n*24,{maxByteLength:n*24+4}));assert.throws(()=>decodeRows(rab,n,p),RangeError);cases++;
}
for(let n=1;n<=256;n++){
 const data=new Float32Array(n*6);for(let i=0;i<n;i++){data[i]=.5;data[n+i]=.5;data[2*n+i]=1;data[3*n+i]=1;data[4*n+i]=.5;}
 assert.deepEqual(decodeRaw(data,[1,6,n],raw),Array(n).fill(expected));cases++;
 assert.throws(()=>decodeRaw(new Float32Array(new SharedArrayBuffer(n*24)),[1,6,n],raw),RangeError);cases++;
}
const trap=()=>{hooks++;throw Error('hook')};const reject=f=>{assert.throws(f,RangeError);controls++};
const data=new Float32Array(row);for(const key of ['length','buffer','subarray','constructor',Symbol.iterator])Object.defineProperty(data,key,{get:trap});assert.deepEqual(decodeRows(data,1,p),[expected]);controls++;
for(const x of [new Proxy(data,{get:trap}),Object.create(Float32Array.prototype),new Int32Array(6)])reject(()=>decodeRows(x,1,p));
const rv=new Float32Array([.5,.5,1,1,.5,0]);Object.defineProperty(rv,'length',{get:trap});assert.deepEqual(decodeRaw(rv,[1,6,1],raw),[expected]);controls++;
for(const dims of [new Proxy([1,6,1],{get:trap}),Object.defineProperty([1,6,1],'2',{get:trap}),[1,6,,],Object.assign(Object.create(Array.prototype),{length:3,0:1,1:6,2:1}),[1,6,1.5],[1,6,16385]])reject(()=>decodeRaw(rv,dims,raw));
const dims=[1,6,1];Object.defineProperty(dims,Symbol.iterator,{get:trap});assert.deepEqual(decodeRaw(rv,dims,raw),[expected]);controls++;
reject(()=>decodeRows(new Float32Array(0),1025,p));reject(()=>requireOutputView(new Float32Array(0),-1));reject(()=>readOutputShape([],1));
const rgb=new Uint8Array([255,128,0]);for(const k of ['length','byteLength','buffer'])Object.defineProperty(rgb,k,{get:trap});assert.deepEqual([...preprocess(rgb,1,1,1,1,15).tensor],[1,Math.fround(128/255),0]);controls++;
reject(()=>preprocess(new Uint8Array(new SharedArrayBuffer(3)),1,1,1,1,15));
class Tensor{constructor(type,data,dims){Object.assign(this,{type,data,dims});}}
let reply={type:'float32',dims:[1,6],data},release=0;
const session={inputNames:['images'],outputNames:['detections'],async run(){return {detections:reply}},async release(){release++}};
const a=makeAdapter(session,Tensor,p,boxes=>boxes.map((_,i)=>i));const input=new Float32Array(36);
assert.deepEqual(await a.infer(input),[expected]);controls++;
reply={type:'float32',dims:Object.defineProperty([1,6],'0',{get:trap}),data};await assert.rejects(()=>a.infer(input),RangeError);controls++;
reply={type:'float32',dims:[1,6],data:new Float32Array(new SharedArrayBuffer(24))};await assert.rejects(()=>a.infer(input),RangeError);controls++;
reply={type:'float32',dims:[1,6],data:new Float32Array(row)};assert.deepEqual(await a.infer(input),[expected]);controls++;
await a.close();assert.equal(release,1);controls++;
assert.equal(hooks,0);
console.log(JSON.stringify({cases,controls,hooks}));
