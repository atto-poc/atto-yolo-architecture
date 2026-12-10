#include "tensor_graph.h"
#ifdef WASM_TEST
#define assert(e) do{if(!(e))__builtin_trap();}while(0)
#else
#include <assert.h>
#include <stdio.h>
#include <pthread.h>
#endif
static unsigned cases,cells,rejects,unchanged;
static int sat(int x){return x< -128?-128:x>127?127:x;}
static int input(unsigned m,int y,int x){return y<0||y>=4||x<0||x>=4?0:(int)((m>>(y*4+x))&1u);}
static int depth(unsigned m,int y,int x){return sat(2*input(m,y,x)-input(m,y-1,x)+input(m,y,x+1)-1);}
static int expected(unsigned m,unsigned c,int y,int x){
 int v=depth(m,y,x),p=-128;
 for(int i=0;i<2;i++)for(int j=0;j<2;j++){int q=depth(m,(y/2)*2+i,(x/2)*2+j);if(q>p)p=q;}
 int t=sat(c?-2*v+3*p-1:3*v-2*p+1);int a=t*3;int q=a/2;if(a%2)q+=a<0?-1:1;return sat(q-2);
}
static void check(concurrent_tensor*d,to_ticket dk,unsigned c,unsigned y,unsigned x,int e){int v=999;assert(ct_read(d,dk,c,y,x,&v)&&v==e);}
#define REJECT(e) do{assert(!(e));rejects++;}while(0)
#ifndef WASM_TEST
static atomic_uint ready,go;
typedef struct {concurrent_tensor*d,*s;to_ticket dk,sk;uint32_t id;int ok;} job;
static void*invoke(void*v){job*j=v;atomic_fetch_add(&ready,1);while(!atomic_load(&go)){}j->ok=ct_graph(j->d,j->dk,j->s,j->sk,j->id);return 0;}
static void races(void){
 for(unsigned i=0;i<64;i++){
  concurrent_tensor a,b,d;to_ticket ak,bk,dk;assert(ct_init(&a,1,32)&&ct_init(&b,2,32)&&ct_init(&d,3,32));
  assert(ct_reshape(&a,1,4,4)&&ct_reshape(&b,1,4,4)&&ct_reshape(&d,2,4,4)&&ct_acquire(&a,1,&ak)&&ct_acquire(&b,1,&bk)&&ct_acquire(&d,1,&dk));
  unsigned m=0x5555u,n=0xaaaau;
  for(unsigned j=0;j<16;j++){assert(ct_write(&a,ak,0,j/4,j%4,(m>>j)&1u));assert(ct_write(&b,bk,0,j/4,j%4,(n>>j)&1u));}
  job x={&d,&a,dk,ak,4,0},y={&d,&b,dk,bk,7,0};pthread_t t,u;atomic_store(&ready,0);atomic_store(&go,0);
  assert(!pthread_create(&t,0,invoke,&x)&&!pthread_create(&u,0,invoke,&y));while(atomic_load(&ready)!=2){}atomic_store(&go,1);assert(!pthread_join(t,0)&&!pthread_join(u,0)&&x.ok&&y.ok);
  int matchA=1,matchB=1;
  for(unsigned c=0;c<2;c++)for(int y0=0;y0<4;y0++)for(int x0=0;x0<4;x0++){int v;assert(ct_read(&d,dk,c,y0,x0,&v));matchA &= v==expected(m,c,y0,x0);matchB &= v==expected(n,c,y0,x0);}
  assert(matchA||matchB);assert(ct_release(&a,ak)&&ct_release(&b,bk)&&ct_release(&d,dk));
 }
}
#endif
int run_tests(void){cases=cells=rejects=unchanged=0;
 concurrent_tensor s,d;to_ticket sk,dk;assert(ct_init(&s,1,UINT32_MAX)&&ct_init(&d,2,UINT32_MAX));
 assert(ct_reshape(&s,1,4,4)&&ct_reshape(&d,2,4,4)&&ct_acquire(&s,1,&sk)&&ct_acquire(&d,1,&dk));
 for(unsigned i=0;i<4096;i++){
  unsigned m=(i*40503u)&65535u;
  for(unsigned j=0;j<16;j++)assert(ct_write(&s,sk,0,j/4,j%4,(m>>j)&1u));
  assert(ct_graph(&d,dk,&s,sk,3));
  for(unsigned c=0;c<2;c++)for(int y=0;y<4;y++)for(int x=0;x<4;x++){check(&d,dk,c,y,x,expected(m,c,y,x));cells++;}
  for(unsigned j=0;j<16;j++)check(&s,sk,0,j/4,j%4,(m>>j)&1u);
  cases++;
 }
 assert(ct_fill(&d,dk,0,32,42));
 REJECT(ct_graph(&d,dk,&s,sk,0));REJECT(ct_graph(&d,dk,&s,sk,UINT32_MAX-1));REJECT(ct_graph(&d,dk,&s,sk,1));REJECT(ct_graph(&d,dk,&s,sk,2));REJECT(ct_graph(&s,sk,&s,sk,3));
 to_ticket stale=sk;assert(ct_release(&s,sk)&&ct_acquire(&s,0,&sk));REJECT(ct_graph(&d,dk,&s,stale,3));
 for(unsigned i=0;i<32;i++){check(&d,dk,i/16,(i/4)%4,i%4,42);unchanged++;}
 assert(ct_release(&d,dk)&&ct_acquire(&d,0,&dk));REJECT(ct_graph(&d,dk,&s,sk,3));
 for(unsigned i=0;i<32;i++){check(&d,dk,i/16,(i/4)%4,i%4,42);unchanged++;}
 assert(ct_release(&d,dk)&&ct_reshape(&d,1,4,8)&&ct_acquire(&d,1,&dk)&&ct_fill(&d,dk,0,32,42));REJECT(ct_graph(&d,dk,&s,sk,3));
 for(unsigned i=0;i<32;i++){check(&d,dk,0,i/8,i%8,42);unchanged++;}
 assert(ct_release(&d,dk)&&ct_reshape(&d,2,4,4)&&ct_acquire(&d,1,&dk));assert(ct_close(&s)&&ct_close(&d));assert(ct_graph(&d,dk,&s,sk,3));assert(ct_release(&s,sk)&&ct_release(&d,dk));assert(ct_drained(&s)&&ct_drained(&d));REJECT(ct_graph(&d,dk,&s,sk,3));
#ifndef WASM_TEST
 races();
#endif
 return 0;
}
unsigned count_cases(void){return cases;}unsigned count_cells(void){return cells;}unsigned count_rejects(void){return rejects;}unsigned count_unchanged(void){return unchanged;}
#ifndef WASM_TEST
int main(void){assert(run_tests()==0);printf("graph_cases=%u oracle_cells=%u input_preservation_checks=%u rejection_controls=%u unchanged_cells=%u concurrent_publication_races=64 threads=128 race_cells=2048 PASS\n",cases,cells,cases*16,rejects,unchanged);}
#endif
