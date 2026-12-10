#include "tensor_concurrent.h"
#ifdef WASM_TEST
#define assert(e) do{if(!(e))__builtin_trap();}while(0)
#define NULL ((void*)0)
#else
#include <assert.h>
#include <pthread.h>
#include <stdio.h>
#endif
static unsigned long concat_cells,quant_cells,race_cells,unchanged_cells;
static unsigned concat_cases,quant_cases,negative;
static void read_eq(concurrent_tensor*t,to_ticket k,unsigned h,unsigned w,unsigned i,int expected){int v=999;assert(ct_read(t,k,i/(h*w),(i/w)%h,i%w,&v)&&v==expected);}
static int lv(unsigned i){return (int)(i%256)-128;}
static int rv(unsigned i){return 127-(int)(i%256);}
static void concat_case(concurrent_tensor*d,concurrent_tensor*l,concurrent_tensor*r,unsigned lc,unsigned rc,unsigned h,unsigned w){
 to_ticket dk,lk,rk;unsigned ln=lc*h*w,rn=rc*h*w;
 assert(ct_reshape(d,lc+rc,h,w)&&ct_reshape(l,lc,h,w)&&ct_reshape(r,rc,h,w));
 assert(ct_acquire(d,1,&dk)&&ct_acquire(l,1,&lk)&&ct_acquire(r,1,&rk));
 for(unsigned i=0;i<ln;i++)assert(ct_write(l,lk,i/(h*w),(i/w)%h,i%w,lv(i)));
 for(unsigned i=0;i<rn;i++)assert(ct_write(r,rk,i/(h*w),(i/w)%h,i%w,rv(i)));
 assert(ct_release(l,lk)&&ct_acquire(l,0,&lk)&&ct_release(r,rk)&&ct_acquire(r,0,&rk));
 assert(ct_concat(d,dk,l,lk,r,rk));
 for(unsigned i=0;i<ln+rn;i++){read_eq(d,dk,h,w,i,i<ln?lv(i):rv(i-ln));concat_cells++;}
 assert(ct_release(d,dk)&&ct_release(l,lk)&&ct_release(r,rk));concat_cases++;
}
/* Independent quotient/remainder rounding, not the implementation's add-half expression. */
static int oracle(int x,uint32_t m,unsigned shift,int z){
 int64_t p=(int64_t)x*m,d=INT64_C(1)<<shift,q=p/d,r=p%d;
 if(r<0)r=-r;
 if(2*r>=d)q+=p<0?-1:1;
 q+=z;return q< -128?-128:q>127?127:(int)q;
}
static void quant_case(concurrent_tensor*d,concurrent_tensor*s,to_ticket dk,to_ticket sk,unsigned c,unsigned h,unsigned w,uint32_t m,unsigned sh,int z){
 assert(ct_requant(d,dk,s,sk,m,sh,z));
 for(unsigned i=0;i<c*h*w;i++){read_eq(d,dk,h,w,i,oracle(lv(i),m,sh,z));quant_cells++;}quant_cases++;
}
#ifndef WASM_TEST
static atomic_uint ready,go;
typedef struct {concurrent_tensor*d,*l,*r;to_ticket dk,lk,rk;int copy,ok;} job;
static void*run(void*v){job*j=v;atomic_fetch_add(&ready,1);while(!atomic_load(&go)){}j->ok=j->copy?ct_copy(j->d,j->dk,0,j->l,j->lk,0,8):ct_concat(j->d,j->dk,j->l,j->lk,j->r,j->rk);return 0;}
#endif
#define REJECT(e) do{assert(!(e));negative++;}while(0)
int run_tests(void){
 concat_cells=quant_cells=race_cells=unchanged_cells=0;concat_cases=quant_cases=negative=0;
 concurrent_tensor a,b,c;assert(ct_init(&a,3,UINT32_MAX)&&ct_init(&b,1,UINT32_MAX)&&ct_init(&c,2,UINT32_MAX));
 for(unsigned l=1;l<16;l++)for(unsigned r=1;r<=16-l;r++)for(unsigned h=1;h<=4;h++)for(unsigned w=1;w<=4;w++)concat_case(&a,&b,&c,l,r,h,w);
 concat_case(&a,&b,&c,7,9,64,64);
 to_ticket ak,bk,ck;assert(ct_reshape(&a,1,4,64)&&ct_reshape(&b,1,4,64)&&ct_acquire(&a,1,&ak)&&ct_acquire(&b,1,&bk));
 for(unsigned i=0;i<256;i++)assert(ct_write(&b,bk,0,i/64,i%64,lv(i)));
 assert(ct_release(&b,bk)&&ct_acquire(&b,0,&bk));
 uint32_t ms[]={0,1,2,3,7,127,255,256,32767,65535};int zs[]={-128,-1,0,1,127};
 for(unsigned m=0;m<sizeof(ms)/sizeof(*ms);m++)for(unsigned sh=0;sh<=31;sh++)for(unsigned z=0;z<sizeof(zs)/sizeof(*zs);z++)quant_case(&a,&b,ak,bk,1,4,64,ms[m],sh,zs[z]);
 assert(ct_release(&a,ak)&&ct_release(&b,bk));
 assert(ct_reshape(&a,16,64,64)&&ct_reshape(&b,16,64,64)&&ct_acquire(&a,1,&ak)&&ct_acquire(&b,1,&bk));
 for(unsigned i=0;i<65536;i++)assert(ct_write(&b,bk,i/4096,(i/64)%64,i%64,lv(i)));
 assert(ct_release(&b,bk)&&ct_acquire(&b,0,&bk));quant_case(&a,&b,ak,bk,16,64,64,65535,16,-1);assert(ct_release(&a,ak)&&ct_release(&b,bk));
 assert(ct_reshape(&a,2,2,4)&&ct_reshape(&b,1,2,4)&&ct_reshape(&c,1,2,4)&&ct_acquire(&a,1,&ak)&&ct_acquire(&b,1,&bk)&&ct_acquire(&c,1,&ck));
 assert(ct_fill(&a,ak,0,16,42));assert(ct_fill(&b,bk,0,8,7));assert(ct_fill(&c,ck,0,8,-9));
 REJECT(ct_concat(&a,ak,&b,bk,&b,bk));REJECT(ct_concat(&a,ak,&a,ak,&c,ck));REJECT(ct_concat(&a,ak,&b,bk,&a,ak));
 REJECT(ct_concat(&a,ak,&b,bk,&c,bk));REJECT(ct_concat(&a,bk,&b,bk,&c,ck));REJECT(ct_concat(NULL,ak,&b,bk,&c,ck));
 to_ticket stale=ck;assert(ct_release(&c,ck)&&ct_reshape(&c,1,4,2)&&ct_acquire(&c,1,&ck));REJECT(ct_concat(&a,ak,&b,bk,&c,ck));REJECT(ct_concat(&a,ak,&b,bk,&c,stale));
 REJECT(ct_requant(&a,ak,&b,bk,1,0,0));REJECT(ct_requant(&b,bk,&b,bk,1,0,0));REJECT(ct_requant(&b,bk,&c,ck,1,0,0));
 for(unsigned i=0;i<16;i++){read_eq(&a,ak,2,4,i,42);unchanged_cells++;}
 assert(ct_release(&c,ck)&&ct_reshape(&c,1,2,4)&&ct_acquire(&c,1,&ck));assert(ct_fill(&c,ck,0,8,-9));
 REJECT(ct_requant(&b,bk,&c,ck,65536,0,0));REJECT(ct_requant(&b,bk,&c,ck,1,32,0));REJECT(ct_requant(&b,bk,&c,ck,1,0,128));REJECT(ct_requant(&b,bk,&c,ck,1,0,-129));
 for(unsigned i=0;i<8;i++){read_eq(&b,bk,2,4,i,7);unchanged_cells++;}
 assert(ct_release(&a,ak)&&ct_acquire(&a,0,&ak));REJECT(ct_concat(&a,ak,&b,bk,&c,ck));assert(ct_release(&a,ak)&&ct_acquire(&a,1,&ak));
 assert(ct_release(&b,bk)&&ct_acquire(&b,0,&bk));REJECT(ct_requant(&b,bk,&c,ck,1,0,0));assert(ct_close(&a)&&ct_close(&b)&&ct_close(&c));assert(ct_concat(&a,ak,&b,bk,&c,ck));
 for(unsigned i=0;i<16;i++)read_eq(&a,ak,2,4,i,i<8?7:-9);
 assert(ct_release(&a,ak)&&ct_release(&b,bk)&&ct_release(&c,ck));REJECT(ct_concat(&a,ak,&b,bk,&c,ck));assert(ct_drained(&a)&&ct_drained(&b)&&ct_drained(&c));
 /* Each of the six owner-ID permutations, racing a three-owner concat
  * against a reverse-direction copy. Only two serial outcomes are allowed. */
#ifndef WASM_TEST
 const unsigned ids[6][3]={{1,2,3},{1,3,2},{2,1,3},{2,3,1},{3,1,2},{3,2,1}};
 for(unsigned i=0;i<192;i++){
  unsigned j=i%6;assert(ct_init(&a,10+i*3+ids[j][0],8)&&ct_init(&b,10+i*3+ids[j][1],8)&&ct_init(&c,10+i*3+ids[j][2],8));
  assert(ct_reshape(&a,2,2,4)&&ct_reshape(&b,1,2,4)&&ct_reshape(&c,1,2,4)&&ct_acquire(&a,1,&ak)&&ct_acquire(&b,1,&bk)&&ct_acquire(&c,1,&ck));
  assert(ct_fill(&a,ak,0,16,42)&&ct_fill(&b,bk,0,8,7)&&ct_fill(&c,ck,0,8,-9));
  job x={&a,&b,&c,ak,bk,ck,0,0},y={&b,&a,NULL,bk,ak,{0,0},1,0};pthread_t t,u;atomic_store(&ready,0);atomic_store(&go,0);
  assert(!pthread_create(&t,0,run,&x)&&!pthread_create(&u,0,run,&y));while(atomic_load(&ready)!=2){}atomic_store(&go,1);assert(!pthread_join(t,0)&&!pthread_join(u,0)&&x.ok&&y.ok);
  int v;assert(ct_read(&a,ak,0,0,0,&v)&&(v==7||v==42));
  for(unsigned k=0;k<16;k++){read_eq(&a,ak,2,4,k,k<8?v:-9);race_cells++;}
  for(unsigned k=0;k<8;k++){read_eq(&b,bk,2,4,k,v);read_eq(&c,ck,2,4,k,-9);race_cells+=2;}
  assert(ct_release(&a,ak)&&ct_release(&b,bk)&&ct_release(&c,ck));
 }
#endif
 return 0;
}
unsigned count_concat(void){return concat_cases;}
unsigned count_concat_cells(void){return (unsigned)concat_cells;}
unsigned count_quant(void){return quant_cases;}
unsigned count_quant_cells(void){return (unsigned)quant_cells;}
unsigned count_negative(void){return negative;}
unsigned count_unchanged(void){return (unsigned)unchanged_cells;}
#ifndef WASM_TEST
int main(void){
 int rc=run_tests();if(rc)return rc;
 printf("concat_cases=%u concat_cells=%lu quant_cases=%u quant_cells=%lu rejection_controls=%u unchanged_cells=%lu races=192 threads=384 race_cells=%lu PASS\n",concat_cases,concat_cells,quant_cases,quant_cells,negative,unchanged_cells,race_cells);
}

#endif
