import assert from 'node:assert/strict';
import {mkdtemp,writeFile,symlink,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {createHash} from 'node:crypto';
import {spawnSync} from 'node:child_process';
import {readVerifiedModel} from '../reference/host/model-bytes.mjs';
import {restoreBoxes} from '../reference/host/restore-boxes.mjs';
const dir=await mkdtemp(join(tmpdir(),'atto-model-'));
try{
 const bytes=Buffer.from('model'),path=join(dir,'model'),digest=createHash('sha256').update(bytes).digest('hex');
 await writeFile(path,bytes);assert.deepEqual(await readVerifiedModel(path,digest),bytes);
 await assert.rejects(()=>readVerifiedModel(path,'0'.repeat(64)));
 await assert.rejects(()=>readVerifiedModel(path,digest,4));
 await assert.rejects(()=>readVerifiedModel(dir,digest));
 await symlink(path,join(dir,'link'));await assert.rejects(()=>readVerifiedModel(join(dir,'link'),digest));
 const fifo=join(dir,'fifo');assert.equal(spawnSync('mkfifo',[fifo]).status,0);await assert.rejects(()=>readVerifiedModel(fifo,digest));
 await writeFile(join(dir,'empty'),'');await assert.rejects(()=>readVerifiedModel(join(dir,'empty'),digest));
 await assert.rejects(()=>readVerifiedModel(path,'bad'));await assert.rejects(()=>readVerifiedModel(path,digest,0));await assert.rejects(()=>readVerifiedModel(join(dir,'missing'),digest));
}finally{await rm(dir,{recursive:true,force:true});}
let cases=0;
for(let w=1;w<=5;w++)for(let h=1;h<=5;h++)for(let tw=1;tw<=5;tw++)for(let th=1;th<=5;th++){
 const fit=tw*h<=th*w,rw=fit?tw:Math.max(1,Math.floor(w*th/h)),rh=fit?Math.max(1,Math.floor(h*tw/w)):th,left=Math.floor((tw-rw)/2),top=Math.floor((th-rh)/2);
 for(let x1=0;x1<tw;x1++)for(let x2=x1+1;x2<=tw;x2++)for(let y1=0;y1<th;y1++)for(let y2=y1+1;y2<=th;y2++){
  const result=restoreBoxes([{x1,x2,y1,y2,cls:0,score:1}],{w,h,tw,th,rw,rh,left,top});
  const l=Math.max(x1,left)-left,r=Math.min(x2,left+rw)-left,t=Math.max(y1,top)-top,b=Math.min(y2,top+rh)-top;
  if(l>=r||t>=b)assert.deepEqual(result,[]);else{
   const f=(a,n,d)=>Number(BigInt(a)*BigInt(n)/BigInt(d)),c=(a,n,d)=>Number((BigInt(a)*BigInt(n)+BigInt(d)-1n)/BigInt(d));
   assert.deepEqual(result,[{x1:f(l,w,rw),x2:c(r,w,rw),y1:f(t,h,rh),y2:c(b,h,rh),cls:0,score:1}]);
  }cases++;
 }
}
console.log('HOST_MODEL_COORDINATE_PASS files=10 coordinates='+cases);
