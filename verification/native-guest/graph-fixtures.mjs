import assert from 'node:assert/strict';
import {readFileSync,writeFileSync,mkdtempSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join,isAbsolute} from 'node:path';
import {spawnSync} from 'node:child_process';
const [backend,compiler,id]=process.argv.slice(2);
assert(process.argv.length===5&&['cranelift','llvm','rust'].includes(backend)&&isAbsolute(compiler)&&['tiny-graph','channel-conv','neck-ops','monotonic-pool','pool-deadline','sleeping-pool'].includes(id));
const mutations={
 'tiny-graph':[['local * 16 + coarse','local * 15 + coarse',2],['local >= 3','local > 3',4],['2586865','2586864',5]],
 'channel-conv':[['(c * h + y) * w + x','(c * h + x) * w + y + 1',1],['26389840','26389841',4],['!= 56','!= 55',5]],
 'neck-ops':[['if a > b','if a < b',1],['if x < -128','if x < -130',3],['!= 65535','!= 65534',5]],
 'monotonic-pool':[['now < deadline','now <= deadline',1]],
 'pool-deadline':[['deadline > now','deadline >= now',1],['if phase == 1','if phase == 0',3],['return 3;','return 2;',4]],
 'sleeping-pool':[['active < workers','active <= workers',3],['mode == 2','mode == 3',4]]
};
const source=readFileSync(new URL('../../tests/conformance/'+id+'.atto',import.meta.url),'utf8');
const work=mkdtempSync(join(tmpdir(),'atto-yolo-fixture-'));
const src=join(work,'guest.atto'),obj=join(work,'guest.o'),bin=join(work,'guest'),driver=join(work,'driver.c'),ir=join(work,'guest.ll');
function run(p,args){const r=spawnSync(p,args,{timeout:60000,maxBuffer:16*1024*1024});assert(!r.error&&!r.signal,String(r.error||r.signal));return r;}
function ok(p,args){const r=run(p,args);assert.equal(r.status,0,p+': '+r.stderr.toString());return r.stdout;}
function qualify(code,expected){
 writeFileSync(src,code);for(const p of [obj,bin,ir])rmSync(p,{force:true});
 if(backend==='rust'){
  for(const profile of [[],['--strict-aot']]){
   rmSync(obj,{force:true});rmSync(bin,{force:true});ok(compiler,[...profile,src,obj]);
   assert.deepEqual([...readFileSync(obj).subarray(0,4)],[127,69,76,70]);ok('cc',[obj,'-o',bin]);
   const r=run(bin,[]);assert.equal(r.status,expected,r.stderr.toString());assert.equal(r.stdout.length,0);assert.equal(r.stderr.length,0);
  }
  return 2;
 }
 if(backend==='cranelift'){
  const bytes=ok(compiler,['emit-object',src]);assert.deepEqual([...bytes.subarray(0,4)],[127,69,76,70]);writeFileSync(obj,bytes);
  writeFileSync(driver,'#include <stdint.h>\nextern int32_t oreslang_scalar_entry(int64_t,int64_t,int64_t,int64_t,int64_t*);\nint main(void){int64_t out=INT64_MIN;int32_t status=oreslang_scalar_entry(0,0,0,0,&out);return status!=0||out!='+expected+';}\n');
 }else{
  const raw=ok(compiler,['--target=host',src]).toString();
  const wrapper=/^define\s+i32\s+@main\(\)([^\n{]*)\{/gm;
  assert.equal([...raw.matchAll(wrapper)].length,1);assert.match(raw,/^define\s+i64\s+@__oreslang_guest_main\(\)/m);
  writeFileSync(ir,raw.replace(wrapper,'define i32 @__atto_host_main_unused()$1{'));ok('clang',['-O2','-c','-x','ir',ir,'-o',obj]);
  assert.deepEqual([...readFileSync(obj).subarray(0,4)],[127,69,76,70]);
  writeFileSync(driver,'#include <stdint.h>\nextern int64_t __oreslang_guest_main(void);\nint main(void){return __oreslang_guest_main()!='+expected+';}\n');
 }
 for(const opt of ['-O0','-O2']){ok('cc',['-std=c11','-Wall','-Wextra','-Werror',opt,driver,obj,'-o',bin]);assert.equal(ok(bin,[]).length,0);}
 return 2;
}
try{
 const ordinary=qualify(source,0);let mutated=0;
 for(const [from,to,expected] of mutations[id]){assert.equal(source.split(from).length,2,from);mutated+=qualify(source.replace(from,to),expected);}
 assert.equal(mutated,2*mutations[id].length);
 console.log(JSON.stringify({backend,id,ordinary,mutated,scope:'bounded scalar fixture only'}));
}finally{rmSync(work,{recursive:true,force:true});}
