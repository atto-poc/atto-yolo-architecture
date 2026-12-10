import {createVisionPipeline} from './pipeline.mjs';
import {createNativeFixtureTransport} from './native-fixture-adapter.mjs';
// This is a fixed synthetic graph identity, not arbitrary model loading.
// The native fixture header generator independently verifies the same digest.
export const fixtureProfile=Object.freeze({width:2,height:1,maxRows:1,classes:1,inputName:'images',outputName:'detections',sha256:'c38b1af101681cd780b06debeac95aaa8db8ae86c00cab6fa489d7d7001ff0d9'});
class FixtureTensor {
 constructor(type,data,dims){this.type=type;this.data=data;this.dims=dims;}
}
// Trusted fixture session only. No external model/profile, no native Ort object
// is exposed. Each successful transport returns the actual wire Float32 values,
// never reconstructed from quantized detections. Pipeline holds its busy fence
// until the subprocess settles, even when the caller cancels.
export function createNativeFixturePipeline({byteBudget,limit=256,controller,worker,allowKnownDiagnostics=false,onReceipt=()=>{}}){
 const transport=createNativeFixtureTransport({controller,worker,allowKnownDiagnostics,onReceipt});
 let closed=false;
 const session={inputNames:['images'],outputNames:['detections'],async run(feeds,names){
  if(closed)throw Error('session closed');
  const t=feeds.images;
  if(names.length!==1||names[0]!=='detections'||!(t instanceof FixtureTensor)||t.type!=='float32'||t.dims.length!==4||t.dims[0]!==1||t.dims[1]!==3||t.dims[2]!==1||t.dims[3]!==2)throw RangeError('fixture signature');
  const data=await transport(t.data);
  return {detections:{type:'float32',dims:[1,6],data}};
 },async release(){closed=true;}};
 return createVisionPipeline(session,FixtureTensor,fixtureProfile,byteBudget,limit);
}
