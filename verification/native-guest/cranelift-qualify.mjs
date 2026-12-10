import assert from 'node:assert/strict';
import { readFileSync, writeFileSync, mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, isAbsolute } from 'node:path';
import { fileURLToPath } from 'node:url';
import { spawnSync } from 'node:child_process';

const arg = process.argv[2];
const selfTest = arg === '--harness-self-test';
assert(process.argv.length === 3 && (selfTest || (arg && isAbsolute(arg))),
  'usage: node cranelift-qualify.mjs /absolute/path/to/orescranelift (or --harness-self-test)');
const template = readFileSync(new URL('./kernels.atto', import.meta.url), 'utf8');
const driver = fileURLToPath(new URL('./cranelift-driver.c', import.meta.url));
const work = mkdtempSync(join(tmpdir(), 'atto-yolo-cranelift-'));
const functions = ['conv_a','conv_b','head'];
const mutations = [['3*c + 4*d','4*c + 3*d'],['4 + a - b + c - d','4 + a + b + c - d'],['9*conv_a','8*conv_a']];
const hits = [54,54,80];
let ordinary = 0, mutated = 0, controls = 0;
function run(program,args) {
  const r = spawnSync(program,args,{timeout:30000,maxBuffer:8*1024*1024});
  assert(!r.error && !r.signal, String(r.error || r.signal));
  return r;
}
function ok(program,args) {
  const r = run(program,args);
  assert.equal(r.status,0,r.stderr.toString());
  assert.equal(r.stderr.length,0,r.stderr.toString());
  return r.stdout;
}
function cControl(k,m,bad=0) {
  const a = m && k===0 ? 'a+2*b+4*c+3*d' : 'a+2*b+3*c+4*d';
  const b = m && k===1 ? '4+a+b+c-d' : '4+a-b+c-d';
  const expr = [a,b,`(${m && k===2 ? 8 : 9})*(${a})+(${b})`][k];
  return `#include <stdint.h>\nint32_t oreslang_scalar_entry(int64_t a,int64_t b,int64_t c,int64_t d,int64_t*out){*out=(${expr})+${bad===1?1:0};return ${bad===2?1:0};}\n`;
}
try {
  const src=join(work,'guest.atto'), obj=join(work,'guest.o'), bin=join(work,'guest');
  const stub=join(work,'control.c');
  const buildControl=(k,m,bad=0)=>{writeFileSync(stub,cControl(k,m,bad));ok('cc',['-std=c11','-O2','-c',stub,'-o',obj]);};
  for(let k=0;k<3;k++) for(let m=0;m<=1;m++) {
    const [from,to]=mutations[k];
    assert.equal(template.split(from).length,2,'mutation must be unique');
    if(selfTest) buildControl(k,m);
    else {
      const source=(m?template.replace(from,to):template)+`\npub fnc main(int a, int b, int c, int d): int { return ${functions[k]}(a,b,c,d); }\n`;
      writeFileSync(src,source);
      const bytes=ok(arg,['emit-object',src]);
      assert.deepEqual([...bytes.subarray(0,4)],[127,69,76,70],'expected Linux ELF object');
      writeFileSync(obj,bytes);
    }
    for(const opt of ['-O0','-O2']) {
      const args=['-std=c11','-Wall','-Wextra','-Werror',opt,'-fsanitize=undefined','-fno-sanitize-recover=all',`-DKERNEL=${k}`,`-DMUTANT=${m}`,driver,obj,'-o',bin];
      ok('cc',args);
      const receipt=`YOLO_SCALAR_PASS kernel=${k} mutant=${m} cases=81 differences=${m?hits[k]:0}\n`;
      assert.equal(ok(bin,[]).toString(),receipt);
      if(m) mutated+=81; else ordinary+=81;
      if(selfTest) for(const bad of [1,2]) {
        buildControl(k,m,bad);ok('cc',args);const rejected=run(bin,[]);
        assert.equal(rejected.status,1);assert.equal(rejected.stdout.length,0);
        assert.match(rejected.stderr.toString(),/mismatch/);controls++;
        buildControl(k,m);
      }
    }
  }
  assert.equal(ordinary,486);assert.equal(mutated,486);
  assert.equal(controls,selfTest?24:0);
  console.log(JSON.stringify({mode:selfTest?'harness-self-test':'cranelift-native',ordinary,mutated,controls,guestRuns:selfTest?0:ordinary+mutated}));
} finally {rmSync(work,{recursive:true,force:true});}
