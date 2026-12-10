#include "tensor_concurrent.h"
#include <assert.h>
#include <stdio.h>
#include <pthread.h>
static int8_t input[TO_CAPACITY];
static int64_t oracle[TO_CAPACITY];
static uint32_t rng=314159u;
static unsigned rnd(void){rng=rng*1664525u+1013904223u;return rng>>24;}
static unsigned long cells;
static void run_case(concurrent_tensor*s,concurrent_tensor*d,unsigned ci,unsigned co,unsigned h,unsigned w,ct_pointwise k){
 to_ticket sk,dk;unsigned plane=h*w;assert(ct_reshape(s,ci,h,w)&&ct_reshape(d,co,h,w));assert(ct_acquire(s,1,&sk)&&ct_acquire(d,1,&dk));
 for(unsigned i=0;i<ci*plane;i++)assert(ct_write(s,sk,i/plane,(i/w)%h,i%w,input[i]));
 for(unsigned o=0;o<co;o++)for(unsigned p=0;p<plane;p++)oracle[o*plane+p]=k.bias[o];
 for(unsigned i=0;i<ci;i++)for(unsigned p=0;p<plane;p++)for(unsigned o=0;o<co;o++)oracle[o*plane+p]+=(int64_t)input[i*plane+p]*k.weight[o][i];
 assert(ct_release(s,sk)&&ct_acquire(s,0,&sk));assert(ct_conv1(d,dk,s,sk,k));
 for(unsigned j=0;j<co*plane;j++){int v;int64_t e=oracle[j];if(e>127)e=127;if(e< -128)e=-128;assert(ct_read(d,dk,j/plane,(j/w)%h,j%w,&v)&&v==e);cells++;}
 assert(ct_release(s,sk)&&ct_release(d,dk));
}
static atomic_uint gate,ready;
typedef struct {concurrent_tensor*d,*s;to_ticket dk,sk;int ok;} task;
static void*work(void*v){task*t=v;ct_pointwise k={0};k.weight[0][0]=1;atomic_fetch_add(&ready,1);while(!atomic_load(&gate)){}t->ok=ct_conv1(t->d,t->dk,t->s,t->sk,k);return 0;}
int main(void){concurrent_tensor a,b;assert(ct_init(&a,1,UINT32_MAX)&&ct_init(&b,2,UINT32_MAX));unsigned cases=0;
 for(unsigned ci=1;ci<=16;ci++)for(unsigned co=1;co<=16;co++)for(unsigned rep=0;rep<4;rep++){
  unsigned h=1+rep,w=1+(ci+co+rep)%7;ct_pointwise k={0};
  for(unsigned i=0;i<ci*h*w;i++)input[i]=(int8_t)((int)rnd()-128);
  for(unsigned o=0;o<co;o++){k.bias[o]=(int)rnd()-128;for(unsigned i=0;i<ci;i++)k.weight[o][i]=(int8_t)((int)(rnd()%7)-3);}
  run_case(&a,&b,ci,co,h,w,k);cases++;
 }
 ct_pointwise k={0};for(unsigned i=0;i<TO_CAPACITY;i++)input[i]=-128;
 for(unsigned o=0;o<16;o++){k.bias[o]=1000000;for(unsigned i=0;i<16;i++)k.weight[o][i]=-128;}
 run_case(&a,&b,16,16,64,64,k);cases++;
 for(unsigned o=0;o<16;o++){k.bias[o]=-1000000;for(unsigned i=0;i<16;i++)k.weight[o][i]=127;}
 run_case(&a,&b,16,16,64,64,k);cases++;
 to_ticket ak,bk;assert(ct_reshape(&a,2,2,3)&&ct_reshape(&b,3,3,2));assert(ct_acquire(&a,1,&ak)&&ct_acquire(&b,1,&bk));assert(ct_fill(&b,bk,0,18,42));
 assert(!ct_conv1(&b,bk,&a,ak,k));assert(!ct_conv1(&a,ak,&a,ak,k));assert(ct_release(&a,ak));to_ticket stale=ak;
 assert(ct_reshape(&a,2,3,2)&&ct_acquire(&a,0,&ak));assert(!ct_conv1(&b,bk,&a,stale,k));assert(!ct_conv1(&a,ak,&b,bk,k));
 k=(ct_pointwise){0};k.bias[2]=1000001;assert(!ct_conv1(&b,bk,&a,ak,k));k.bias[2]=-1000001;assert(!ct_conv1(&b,bk,&a,ak,k));
 for(unsigned j=0;j<18;j++){int v;assert(ct_read(&b,bk,j/6,(j/2)%3,j%2,&v)&&v==42);}
 k.bias[2]=0;k.bias[15]=INT32_MAX;assert(ct_close(&a)&&ct_close(&b));assert(ct_conv1(&b,bk,&a,ak,k));assert(ct_release(&a,ak)&&ct_release(&b,bk));assert(!ct_conv1(&b,bk,&a,ak,k));
 for(unsigned i=0;i<128;i++){
  assert(ct_init(&a,3+2*i,8)&&ct_init(&b,4+2*i,8));assert(ct_reshape(&a,1,4,4)&&ct_reshape(&b,1,4,4));assert(ct_acquire(&a,1,&ak)&&ct_acquire(&b,1,&bk));assert(ct_fill(&a,ak,0,16,7)&&ct_fill(&b,bk,0,16,-9));
  task x={&a,&b,ak,bk,0},y={&b,&a,bk,ak,0};pthread_t t,u;atomic_store(&ready,0);atomic_store(&gate,0);assert(!pthread_create(&t,0,work,&x)&&!pthread_create(&u,0,work,&y));while(atomic_load(&ready)!=2){}atomic_store(&gate,1);assert(!pthread_join(t,0)&&!pthread_join(u,0)&&x.ok&&y.ok);
  int v;assert(ct_read(&a,ak,0,0,0,&v)&&(v==7||v==-9));for(unsigned j=0;j<16;j++){int q;assert(ct_read(&a,ak,0,j/4,j%4,&q)&&q==v);assert(ct_read(&b,bk,0,j/4,j%4,&q)&&q==v);}assert(ct_release(&a,ak)&&ct_release(&b,bk));
 }
 printf("pointwise_cases=%u oracle_cells=%lu rejection_controls=7 unchanged_cells=18 opposing_races=128 threads=256 race_cells=4096 PASS\n",cases,cells);
}
