import assert from 'node:assert/strict';
import {readFileSync,writeFileSync,mkdtempSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join,isAbsolute} from 'node:path';
import {pathToFileURL} from 'node:url';
import {spawnSync} from 'node:child_process';
const [backend,compiler]=process.argv.slice(2);
assert(process.argv.length===4&&['forge','js'].includes(backend)&&isAbsolute(compiler));
const template=readFileSync(new URL('./binary-components.atto',import.meta.url),'utf8');
const work=mkdtempSync(join(tmpdir(),'atto-yolo-extra-'));
const cc=process.env.CC||'cc';
let ordinary=0,mutated=0;
function run(p,args){const r=spawnSync(p,args,{cwd:work,encoding:'utf8',timeout:60000,maxBuffer:16*1024*1024});assert(!r.error&&!r.signal,String(r.error||r.signal));assert.equal(r.status,0,p+': '+r.stderr);return r.stdout;}
try {
 const api=backend==='js'?await import(pathToFileURL(compiler).href):null;
 async function execute(code,fn,args,expected,mutant=false){
   const source=code+'\npub fnc main(): int { return '+fn+'('+args.join(',')+'); }\n';
   if(backend==='js'){
     const esm=api.compileIR(api.compileToIR(source));
     assert.equal(typeof esm,'string');assert(esm.length>0);
     const mod=await import('data:text/javascript;base64,'+Buffer.from(esm).toString('base64'));
     assert.equal(typeof mod.main,'function');assert.equal(mod.main(),BigInt(expected));
     if(mutant)mutated++;else ordinary++;
   }else{
     for(const f of ['guest.s','guest.o','guest'])rmSync(join(work,f),{force:true});
     writeFileSync(join(work,'guest.atto'),source);
     const asm=run(compiler,['emit-call-asm','x86_64',join(work,'guest.atto')]);
     assert(asm.trim().length>0);writeFileSync(join(work,'guest.s'),asm);
     run(cc,['-c','guest.s','-o','guest.o']);
     assert.deepEqual([...readFileSync(join(work,'guest.o')).subarray(0,4)],[127,69,76,70]);
     assert.equal(run('nm',['-u','guest.o']).trim(),'');
     writeFileSync(join(work,'driver.c'),'#include <stdint.h>\nstruct outcome {int64_t value;uint64_t tag,effect;};\nextern void oresforge_entry_effect(struct outcome*);\nint main(void){struct outcome o={INT64_MIN,1,1};oresforge_entry_effect(&o);return o.value!='+expected+'LL||o.tag||o.effect;}\n');
     for(const opt of ['-O0','-O2']){
       run(cc,['-std=c11','-Wall','-Wextra','-Werror',opt,'driver.c','guest.o','-o','guest']);
       assert.equal(run(join(work,'guest'),[]),'');
       if(mutant)mutated++;else ordinary++;
     }
   }
 }
 for(let n=0;n<16;n++){
   const p=[0,1,2,3].map(i=>(n>>i)&1),sum=p.reduce((a,b)=>a+b,0);
   await execute(template,'cell',p,sum);
   await execute(template,'selected',p,sum>=3?1:0);
 }
 for(let a=0;a<=4;a++)for(let b=a;b<=16;b++)await execute(template,'fused',[a,b],a*16+b);
 for(const [from,to,fn,args,good,bad] of [['a+b+c+d','a+b+c','cell',[0,0,0,1],1,0],['local*16+coarse','local*15+coarse','fused',[1,1],17,16],['-3*a*b*c*d','-2*a*b*c*d','selected',[1,1,1,1],1,2]]){
   assert.equal(template.split(from).length,2);assert.notEqual(good,bad);
   await execute(template.replace(from,to),fn,args,bad,true);
 }
 const factor=backend==='forge'?2:1;
 assert.equal(ordinary,107*factor);assert.equal(mutated,3*factor);
 console.log(JSON.stringify({backend,ordinary,mutated,scope:backend==='forge'?'native x86_64 value/tag/effect':'compiled ESM bigint'}));
}finally{rmSync(work,{recursive:true,force:true});}
