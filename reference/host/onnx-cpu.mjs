import {open} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {validateProfile,makeAdapter} from './inference-contract.mjs';
import {nms} from './nms.mjs';
// Trusted locally supplied self-contained ONNX model. Never downloads weights.
export async function openCpuModel(path,profile,maxModelBytes=134217728){
 const p=validateProfile(profile);
 if(!Number.isInteger(maxModelBytes)||maxModelBytes<1||maxModelBytes>268435456)throw RangeError("model byte cap");
 const fd=await open(path,'r');let bytes;
 try{
  const stat=await fd.stat();
  if(!stat.isFile()||stat.size<1||stat.size>maxModelBytes)throw RangeError("model size");
  bytes=Buffer.alloc(stat.size);
  let offset=0;while(offset<bytes.length){const {bytesRead}=await fd.read(bytes,offset,bytes.length-offset,offset);if(!bytesRead)throw Error("short model");offset+=bytesRead;}
  const extra=Buffer.alloc(1);if((await fd.read(extra,0,1,offset)).bytesRead!==0)throw Error("model grew");
 }finally{await fd.close();}
 if(createHash('sha256').update(bytes).digest('hex')!==p.sha256)throw Error("model digest mismatch");
 const ort=await import('onnxruntime-node');
 const session=await ort.InferenceSession.create(bytes,{executionProviders:['cpu'],intraOpNumThreads:1,interOpNumThreads:1,executionMode:'sequential'});
 try{return makeAdapter(session,ort.Tensor,p,nms);}catch(e){await session.release();throw e;}
}
