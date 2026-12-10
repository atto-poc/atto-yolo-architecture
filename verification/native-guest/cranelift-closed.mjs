import assert from 'node:assert/strict';
import { readFileSync, writeFileSync, mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, isAbsolute } from 'node:path';
import { spawnSync } from 'node:child_process';

const compiler = process.argv[2];
assert(process.argv.length===3 && compiler && isAbsolute(compiler),
  'usage: node cranelift-closed.mjs /absolute/path/to/orescranelift');
const template=readFileSync(new URL('./kernels.atto',import.meta.url),'utf8');
const work=mkdtempSync(join(tmpdir(),'atto-yolo-closed-'));
const kernels=['conv_a','conv_b','head'];
const mutations=[['3*c + 4*d','4*c + 3*d'],['4 + a - b + c - d','4 + a + b + c - d'],['9*conv_a','8*conv_a']];
const hits=[54,54,80];
function run(program,args) {
  const r=spawnSync(program,args,{timeout:30000,maxBuffer:8*1024*1024});
  assert(!r.error&&!r.signal,String(r.error||r.signal));
  return r;
}
function ok(program,args) {
  const r=run(program,args);
  assert.equal(r.status,0,r.stderr.toString());
  assert.equal(r.stderr.length,0,r.stderr.toString());
  return r.stdout;
}
function oracle(p,k,m) {
  const q=p.map(BigInt);
  const dot=(w,b)=>q.reduce((a,x,j)=>a+x*BigInt(w[j]),b);
  const a=dot(m&&k===0?[1,2,4,3]:[1,2,3,4],0n);
  const b=dot(m&&k===1?[1,1,1,-1]:[1,-1,1,-1],4n);
  return [a,b,BigInt(m&&k===2?8:9)*a+b][k];
}
let ordinary=0,mutated=0;
try {
  const src=join(work,'guest.atto'),obj=join(work,'guest.o'),driver=join(work,'driver.c'),bin=join(work,'guest');
  // Record the separate dynamic linked-main admission boundary, never a pass.
  writeFileSync(src,template+'\npub fnc main(int a,int b,int c,int d): int { return head(a,b,c,d); }\n');
  const rejected=run(compiler,['emit-object',src]);
  assert.equal(rejected.status,1);
  assert.equal(rejected.stdout.length,0);
  assert.match(rejected.stderr.toString(),/E_LINK_MAIN_ARITY/);
  for(let k=0;k<3;k++)for(let m=0;m<=1;m++){
    const [from,to]=mutations[k];
    assert.equal(template.split(from).length,2);
    let different=0;
    for(let n=0;n<81;n++){
      const p=[0,1,2,3].map(i=>Math.floor(n/3**i)%3);
      const expected=oracle(p,k,m);
      different+=Number(expected!==oracle(p,k,0));
      writeFileSync(src,(m?template.replace(from,to):template)+'\npub fnc main(): int { return '+kernels[k]+'('+p.join(',')+'); }\n');
      const bytes=ok(compiler,['emit-object',src]);
      assert.deepEqual([...bytes.subarray(0,4)],[127,69,76,70]);
      writeFileSync(obj,bytes);
      writeFileSync(driver,'#include <stdint.h>\nextern int32_t oreslang_scalar_entry(int64_t,int64_t,int64_t,int64_t,int64_t*);\nint main(void){int64_t out=INT64_MIN;int32_t s=oreslang_scalar_entry(0,0,0,0,&out);return s!=0||out!='+expected+';}\n');
      for(const opt of ['-O0','-O2']){
        ok('cc',['-std=c11','-Wall','-Wextra','-Werror',opt,'-fsanitize=undefined','-fno-sanitize-recover=all',driver,obj,'-o',bin]);
        assert.equal(ok(bin,[]).length,0);
        if(m)mutated++;else ordinary++;
      }
    }
    assert.equal(different,m?hits[k]:0);
  }
  assert.equal(ordinary,486);assert.equal(mutated,486);
  console.log(JSON.stringify({mode:'cranelift-closed-aot',ordinary,mutated,guestRuns:ordinary+mutated,dynamicLinkedEntry:'EXPECTED_REJECTION'}));
}finally{rmSync(work,{recursive:true,force:true});}
