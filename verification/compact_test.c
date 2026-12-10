#include "tensor_graph.h"
#ifdef WASM_TEST
#define assert(e) do{if(!(e))__builtin_trap();}while(0)
#else
#include <assert.h>
#include <stdio.h>
#include <pthread.h>
#endif
static unsigned cases,cells,parity,preserved,rejected,unchanged,racecells;
static int sat(int v){return v< -128?-128:v>127?127:v;}
/* Independent scatter depthwise oracle, then explicitly pool and broadcast. */
static void oracle(const int8_t*in,int*out){
 int d[16],p[4]={-128,-128,-128,-128};
 for(unsigned i=0;i<16;i++)d[i]=-1;
 for(unsigned i=0;i<16;i++){
  d[i]+=2*in[i];if(i<12)d[i+4]-=in[i];if(i%4)d[i-1]+=in[i];
 }
 for(unsigned i=0;i<16;i++){
  d[i]=sat(d[i]);unsigned j=(i/8)*2+(i%4)/2;if(d[i]>p[j])p[j]=d[i];
 }
 for(unsigned i=0;i<16;i++)for(unsigned c=0;c<2;c++){
  int v=p[(i/8)*2+(i%4)/2];int a=3*sat(c?3*v-2*d[i]-1:3*d[i]-2*v+1);
  int q=a/2;if(a%2)q+=a<0?-1:1;out[c*16+i]=sat(q-2);
 }
}
static int get(concurrent_tensor*t,to_ticket k,unsigned i){int v=999;assert(ct_read(t,k,i/16,(i/4)%4,i%4,&v));return v;}
static void check_case(concurrent_tensor*s,to_ticket sk,concurrent_tensor*d,to_ticket dk,concurrent_tensor*r,to_ticket rk,const int8_t*in,int compare){
 int expected[32];oracle(in,expected);
 for(unsigned i=0;i<16;i++)assert(ct_write(s,sk,0,i/4,i%4,in[i]));
 assert(ct_graph_compact(d,dk,s,sk));
 if(compare)assert(ct_graph(r,rk,s,sk,4));
 for(unsigned i=0;i<32;i++){int v=get(d,dk,i);assert(v==expected[i]);cells++;if(compare){assert(v==get(r,rk,i));parity++;}}
 for(unsigned i=0;i<16;i++){assert(get(s,sk,i)==in[i]);preserved++;}cases++;
}
#ifndef WASM_TEST
static atomic_uint ready,go;
typedef struct{concurrent_tensor*d,*s;to_ticket dk,sk;int fill,ok;} job;
static void*run(void*v){job*j=v;atomic_fetch_add(&ready,1);while(!atomic_load(&go)){}j->ok=j->fill?ct_fill(j->s,j->sk,0,16,-128):ct_graph_compact(j->d,j->dk,j->s,j->sk);return 0;}
static void races(concurrent_tensor*s,to_ticket sk,concurrent_tensor*d,to_ticket dk,concurrent_tensor*r,to_ticket rk){
 int a[32],b[32];int8_t in[16];for(unsigned i=0;i<16;i++)in[i]=127;oracle(in,a);for(unsigned i=0;i<16;i++)in[i]=-128;oracle(in,b);
 for(unsigned mode=0;mode<2;mode++)for(unsigned i=0;i<128;i++){
  assert(ct_fill(s,sk,0,16,127)&&ct_fill(r,rk,0,16,-128));
  job x={d,s,dk,sk,0,0},y=mode?(job){d,r,dk,rk,0,0}:(job){d,s,dk,sk,1,0};pthread_t t,u;atomic_store(&ready,0);atomic_store(&go,0);
  assert(!pthread_create(&t,0,run,&x)&&!pthread_create(&u,0,run,&y));while(atomic_load(&ready)!=2){}atomic_store(&go,1);assert(!pthread_join(t,0)&&!pthread_join(u,0)&&x.ok&&y.ok);
  int ma=1,mb=1;for(unsigned j=0;j<32;j++){int v=get(d,dk,j);ma&=v==a[j];mb&=v==b[j];racecells++;}assert(ma||mb);
 }
}
#endif
#define REJECT(e) do{assert(!(e));rejected++;}while(0)
int run_tests(void){
 cases=cells=parity=preserved=rejected=unchanged=racecells=0;
 concurrent_tensor s,d,r;to_ticket sk,dk,rk;assert(ct_init(&s,1,UINT32_MAX)&&ct_init(&d,2,UINT32_MAX)&&ct_init(&r,3,UINT32_MAX));
 assert(ct_reshape(&s,1,4,4)&&ct_reshape(&d,2,4,4)&&ct_reshape(&r,2,4,4)&&ct_acquire(&s,1,&sk)&&ct_acquire(&d,1,&dk)&&ct_acquire(&r,1,&rk));
 int8_t in[16];for(unsigned m=0;m<65536;m++){for(unsigned i=0;i<16;i++)in[i]=(m>>i)&1u;check_case(&s,sk,&d,dk,&r,rk,in,(m%16)==0);}
 for(int v=-128;v<=127;v++){for(unsigned i=0;i<16;i++)in[i]=(int8_t)v;check_case(&s,sk,&d,dk,&r,rk,in,1);}
 uint32_t rng=123456789;for(unsigned m=0;m<8192;m++){for(unsigned i=0;i<16;i++){rng=rng*1664525u+1013904223u;in[i]=(int8_t)((int)(rng>>24)-128);}check_case(&s,sk,&d,dk,&r,rk,in,1);}
 assert(ct_fill(&d,dk,0,32,42));REJECT(ct_graph_compact(&s,sk,&s,sk));REJECT(ct_graph_compact(&d,sk,&s,sk));REJECT(ct_graph_compact(&d,dk,&s,dk));
 to_ticket old=sk;assert(ct_release(&s,sk)&&ct_acquire(&s,0,&sk));REJECT(ct_graph_compact(&d,dk,&s,old));
 for(unsigned i=0;i<32;i++){assert(get(&d,dk,i)==42);unchanged++;}
 assert(ct_release(&d,dk)&&ct_acquire(&d,0,&dk));REJECT(ct_graph_compact(&d,dk,&s,sk));for(unsigned i=0;i<32;i++){assert(get(&d,dk,i)==42);unchanged++;}
 assert(ct_release(&d,dk)&&ct_acquire(&d,1,&dk)&&ct_release(&s,sk)&&ct_reshape(&s,1,2,8)&&ct_acquire(&s,1,&sk));REJECT(ct_graph_compact(&d,dk,&s,sk));for(unsigned i=0;i<32;i++){assert(get(&d,dk,i)==42);unchanged++;}
 assert(ct_release(&s,sk)&&ct_reshape(&s,1,4,4)&&ct_acquire(&s,1,&sk)&&ct_release(&d,dk)&&ct_reshape(&d,1,4,8)&&ct_acquire(&d,1,&dk)&&ct_fill(&d,dk,0,32,42));REJECT(ct_graph_compact(&d,dk,&s,sk));for(unsigned i=0;i<32;i++){int v;assert(ct_read(&d,dk,0,i/8,i%8,&v)&&v==42);unchanged++;}
 assert(ct_release(&d,dk)&&ct_reshape(&d,2,4,4)&&ct_acquire(&d,1,&dk));
#ifndef WASM_TEST
 assert(ct_release(&r,rk)&&ct_reshape(&r,1,4,4)&&ct_acquire(&r,1,&rk));races(&s,sk,&d,dk,&r,rk);
#endif
 assert(ct_close(&s)&&ct_close(&d)&&ct_graph_compact(&d,dk,&s,sk));assert(ct_release(&s,sk)&&ct_release(&d,dk)&&ct_release(&r,rk));REJECT(ct_graph_compact(&d,dk,&s,sk));assert(ct_drained(&s)&&ct_drained(&d));return 0;
}
unsigned count_cases(void){return cases;}unsigned count_cells(void){return cells;}unsigned count_parity(void){return parity;}unsigned count_preserved(void){return preserved;}unsigned count_rejected(void){return rejected;}unsigned count_unchanged(void){return unchanged;}
#ifndef WASM_TEST
int main(void){assert(run_tests()==0);printf("cases=%u cells=%u composed_parity=%u preserved=%u rejected=%u unchanged=%u races=256 threads=512 race_cells=%u PASS\n",cases,cells,parity,preserved,rejected,unchanged,racecells);}
#endif
