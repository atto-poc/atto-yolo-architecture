import {readVerifiedModel} from './model-bytes.mjs';
import {validateProfile,makeAdapter} from './inference-contract.mjs';
import {nms} from './nms.mjs';
// Trusted locally supplied self-contained ONNX model. Never downloads weights.
export async function openCpuModel(path,profile,maxModelBytes=134217728){
 const p=validateProfile(profile);
 if(!Number.isInteger(maxModelBytes)||maxModelBytes<1||maxModelBytes>268435456)throw RangeError("model byte cap");
 const bytes=await readVerifiedModel(path,p.sha256,maxModelBytes);
 const ort=await import('onnxruntime-node');
 const session=await ort.InferenceSession.create(bytes,{executionProviders:['cpu'],intraOpNumThreads:1,interOpNumThreads:1,executionMode:'sequential'});
 try{return makeAdapter(session,ort.Tensor,p,nms);}catch(e){await session.release();throw e;}
}
