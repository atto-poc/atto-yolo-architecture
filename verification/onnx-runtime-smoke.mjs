import assert from 'node:assert/strict';
import {mkdtemp,writeFile,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {createHash} from 'node:crypto';
import {fixtureBytes} from './onnx-reshape-fixture.mjs';
import {openCpuModel} from '../reference/host/onnx-cpu.mjs';
const dir=await mkdtemp(join(tmpdir(),'atto-onnx-'));
try{
 const bytes=fixtureBytes(),path=join(dir,'reshape.onnx');
 await writeFile(path,bytes,{flag:'wx'});
 const p={width:2,height:1,maxRows:1,classes:1,inputName:'images',outputName:'detections',sha256:createHash('sha256').update(bytes).digest('hex')};
 await assert.rejects(()=>openCpuModel(path,{...p,sha256:'0'.repeat(64)}),/digest mismatch/);
 await assert.rejects(()=>openCpuModel(path,p,bytes.length-1),/model size/);
 const model=await openCpuModel(path,p);
 try{
  for(const score of [.25,.75]){
   const out=await model.infer(new Float32Array([0,0,1,1,score,0]));
   assert.deepEqual(out,[{x1:0,y1:0,x2:1,y2:1,score:score*1000000,cls:0}]);
  }
 }finally{await model.close();}
 console.log('ONNX_CPU_SYNTHETIC_GRAPH_PASS cases=2 negative=2');
}finally{await rm(dir,{recursive:true,force:true});}
