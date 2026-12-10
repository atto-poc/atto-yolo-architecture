import assert from 'node:assert/strict';
import {readFileSync,writeFileSync,mkdtempSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join,isAbsolute} from 'node:path';
import {spawnSync} from 'node:child_process';
const [backend,compiler]=process.argv.slice(2);
assert(process.argv.length===4&&['rust','cranelift','llvm'].includes(backend)&&isAbsolute(compiler));
const template=readFileSync(new URL('./binary-components.atto',import.meta.url),'utf8');
const work=mkdtempSync(join(tmpdir(),'atto-yolo-components-'));
const src=join(work,'guest.atto'),obj=join(work,'guest.o'),bin=join(work,'guest'),driver=join(work,'driver.c'),ir=join(work,'guest.ll');
function run(p,args){const r=spawnSync(p,args,{timeout:60000,maxBuffer:16*1024*1024});assert(!r.error&&!r.signal,String(r.error||r.signal));return r;}
function ok(p,args){const r=run(p,args);assert.equal(r.status,0,p+': '+r.stderr.toString());return r.stdout;}
function execute(code,fn,args,expected){
 writeFileSync(src,code+'\npub fnc main(): int { return '+fn+'('+args.join(',')+'); }\n');for(const p of [obj,bin,ir])rmSync(p,{force:true});
 if(backend==='rust'){
  for(const profile of [[],['--strict-aot']]){
   rmSync(obj,{force:true});rmSync(bin,{force:true});ok(compiler,[...profile,src,obj]);
   assert.deepEqual([...readFileSync(obj).subarray(0,4)],[127,69,76,70]);ok('cc',[obj,'-o',bin]);
   const r=run(bin,[]);assert.equal(r.status,expected,r.stderr.toString());assert.equal(r.stdout.length,0);assert.equal(r.stderr.length,0);
  }
 }else{
  if(backend==='cranelift'){
   const bytes=ok(compiler,['emit-object',src]);assert.deepEqual([...bytes.subarray(0,4)],[127,69,76,70]);writeFileSync(obj,bytes);
   writeFileSync(driver,'#include <stdint.h>\nextern int32_t oreslang_scalar_entry(int64_t,int64_t,int64_t,int64_t,int64_t*);\nint main(void){int64_t out=INT64_MIN;int32_t status=oreslang_scalar_entry(0,0,0,0,&out);return status!=0||out!='+expected+';}\n');
  }else{
   const raw=ok(compiler,['--target=host',src]).toString(),wrapper=/^define\s+i32\s+@main\(\)([^\n{]*)\{/gm;
   assert.equal([...raw.matchAll(wrapper)].length,1);assert.match(raw,/^define\s+i64\s+@__oreslang_guest_main\(\)/m);
   writeFileSync(ir,raw.replace(wrapper,'define i32 @__atto_host_main_unused()$1{'));ok('clang',['-O2','-c','-x','ir',ir,'-o',obj]);
   assert.deepEqual([...readFileSync(obj).subarray(0,4)],[127,69,76,70]);writeFileSync(driver,'#include <stdint.h>\nextern int64_t __oreslang_guest_main(void);\nint main(void){return __oreslang_guest_main()!='+expected+';}\n');
  }
  for(const opt of ['-O0','-O2']){ok('cc',['-std=c11','-Wall','-Wextra','-Werror',opt,driver,obj,'-o',bin]);assert.equal(ok(bin,[]).length,0);}
 }
 return 2;
}
try{
 let ordinary=0,mutated=0;
 for(let n=0;n<16;n++){
  const p=[0,1,2,3].map(i=>(n>>i)&1);
  const count=p.reduce((a,b)=>a+b,0);
  ordinary+=execute(template,'cell',p,count);
  ordinary+=execute(template,'selected',p,count>=3?1:0);
 }
 for(let a=0;a<=4;a++)for(let b=a;b<=16;b++)ordinary+=execute(template,'fused',[a,b],a*16+b);
 for(const [from,to,fn,args,good,bad] of [['a+b+c+d','a+b+c','cell',[0,0,0,1],1,0],['local*16+coarse','local*15+coarse','fused',[1,1],17,16],['-3*a*b*c*d','-2*a*b*c*d','selected',[1,1,1,1],1,2]]){
  assert.equal(template.split(from).length,2);assert.notEqual(good,bad);mutated+=execute(template.replace(from,to),fn,args,bad);
 }
 assert.equal(ordinary,214);assert.equal(mutated,6);
 console.log(JSON.stringify({backend,ordinary,mutated,scope:'binary-only polynomial components, not general conditional or division lowering'}));
}finally{rmSync(work,{recursive:true,force:true});}
