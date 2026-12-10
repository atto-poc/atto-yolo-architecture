import assert from 'node:assert/strict';
import { readFileSync,writeFileSync,mkdtempSync,rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join,isAbsolute } from 'node:path';
import { spawnSync } from 'node:child_process';

const [mode,compiler]=process.argv.slice(2);
assert(process.argv.length===4 && ['llvm','wasm32'].includes(mode) && isAbsolute(compiler),
  'usage: node llvm-wasm-qualify.mjs llvm|wasm32 /absolute/path/to/oreslang-llvmc');
const template=readFileSync(new URL('./kernels.atto',import.meta.url),'utf8');
const work=mkdtempSync(join(tmpdir(),'atto-yolo-llvm-'));
const kernels=['conv_a','conv_b','head'];
const mutations=[['3*c + 4*d','4*c + 3*d'],['4 + a - b + c - d','4 + a + b + c - d'],['9*conv_a','8*conv_a']];
const hits=[54,54,80];
const clang=process.env.CLANG||'clang',ld=process.env.WASM_LD||'wasm-ld';
const builtins=process.env.WASM_BUILTINS;
if(mode==='wasm32')assert(builtins&&isAbsolute(builtins),'absolute compiler-rt Wasm builtins archive required');
function ok(program,args) {
  const r=spawnSync(program,args,{encoding:'utf8',timeout:60000,maxBuffer:16*1024*1024});
  assert(!r.error&&!r.signal,String(r.error||r.signal));
  assert.equal(r.status,0,program+': '+r.stderr);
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
  const src=join(work,'guest.atto'),ir=join(work,'guest.ll'),obj=join(work,'guest.o'),bin=join(work,'guest'),driver=join(work,'observer.c'),wasm=join(work,'guest.wasm');
  writeFileSync(driver,'#include <stdint.h>\n#include <inttypes.h>\n#include <stdio.h>\nextern int64_t __oreslang_guest_main(void);\nint main(void){printf("%" PRId64 "\\n",__oreslang_guest_main());return 0;}\n');
  for(let k=0;k<3;k++)for(let m=0;m<=1;m++){
    const [from,to]=mutations[k];
    assert.equal(template.split(from).length,2);
    let different=0;
    for(let n=0;n<81;n++){
      const p=[0,1,2,3].map(i=>Math.floor(n/3**i)%3);
      const expected=oracle(p,k,m);
      different+=Number(expected!==oracle(p,k,0));
      writeFileSync(src,(m?template.replace(from,to):template)+'\npub fnc main(): int { return '+kernels[k]+'('+p.join(',')+'); }\n');
      const raw=ok(compiler,[mode==='llvm'?'--target=host':'--target=wasm32',src]);
      assert(raw.length>0&&raw.length<=4*1024*1024);
      for(const path of [ir,obj,bin,wasm])rmSync(path,{force:true});
      if(mode==='llvm'){
        const wrapper=/^define\s+i32\s+@main\(\)([^\n{]*)\{/gm;
        assert.equal([...raw.matchAll(wrapper)].length,1,'expected unique compiler-generated native wrapper');
        assert.match(raw,/^define\s+i64\s+@__oreslang_guest_main\(\)/m);
        writeFileSync(ir,raw.replace(wrapper,'define i32 @__atto_host_main_unused()$1{'));
        ok(clang,['-O2','-c','-x','ir',ir,'-o',obj]);
        assert.deepEqual([...readFileSync(obj).subarray(0,4)],[127,69,76,70]);
        ok(clang,['-O2',driver,obj,'-o',bin]);
        assert.equal(ok(bin,[]),expected+'\n');
      }else{
        assert.match(raw,/wasm32/);
        assert.match(raw,/@main\b/);
        writeFileSync(ir,raw);
        ok(clang,['--target=wasm32-unknown-unknown','-Oz','-nostdlib','-mno-bulk-memory','-mno-reference-types','-mno-simd128','-x','ir','-c',ir,'-o',obj]);
        ok(ld,['--no-entry','--export=main','--export-memory','--initial-memory=131072','--max-memory=131072','--gc-sections',obj,builtins,'-o',wasm]);
        const bytes=readFileSync(wasm);assert(bytes.length>8&&bytes.length<=16*1024*1024&&WebAssembly.validate(bytes));
        const mod=new WebAssembly.Module(bytes);
        assert.equal(WebAssembly.Module.imports(mod).length,0,'no host inference imports');
        const instance=new WebAssembly.Instance(mod,{});
        assert.equal(typeof instance.exports.main,'function');
        const observed=instance.exports.main();
        assert.equal(typeof observed,'bigint','expected full-width Wasm i64 result');
        assert.equal(observed,expected);
      }
      if(m)mutated++;else ordinary++;
    }
    assert.equal(different,m?hits[k]:0);
  }
  assert.equal(ordinary,243);assert.equal(mutated,243);
  console.log(JSON.stringify({mode,ordinary,mutated,guestRuns:ordinary+mutated,scope:mode==='llvm'?'native-i64-observer':'import-free-core-wasm32-not-native-aot'}));
}finally{rmSync(work,{recursive:true,force:true});}
