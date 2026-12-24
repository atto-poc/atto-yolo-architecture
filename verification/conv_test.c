#include "tensor_concurrent.h"
#include <assert.h>
#include <stdio.h>
#include <stdint.h>
#include <pthread.h>
static int32_t oracle[TO_CAPACITY];
static int8_t values[TO_CAPACITY];
static unsigned rng=123456789u;
static unsigned random_u(void){rng=rng*1664525u+1013904223u;return rng;}
static unsigned checks;
static void verify(concurrent_tensor*d,to_ticket dk,unsigned c,unsigned h,unsigned w,int bias,ct_kernel3 k){
 unsigned n=c*h*w;
 for(unsigned i=0;i<n;i++)oracle[i]=bias;
 /* Independent scatter oracle: each input distributes to affected outputs. */
 for(unsigned z=0;z<c;z++)for(unsigned y=0;y<h;y++)for(unsigned x=0;x<w;x++)
  for(int j=0;j<9;j++){
   int dy=(int)y+1-j/3,dx=(int)x+1-j%3;
   if(dy>=0&&dy<(int)h&&dx>=0&&dx<(int)w)oracle[(z*h+(unsigned)dy)*w+(unsigned)dx]+=(int32_t)values[(z*h+y)*w+x]*k.weight[j];
  }
 for(unsigned i=0;i<n;i++){int actual=999,expected=oracle[i];if(expected>127)expected=127;if(expected< -128)expected=-128;
  assert(ct_read(d,dk,i/(h*w),(i/w)%h,i%w,&actual)&&actual==expected);checks++;}
}
static void run_case(concurrent_tensor*s,concurrent_tensor*d,unsigned c,unsigned h,unsigned w,ct_kernel3 k,int bias){
 to_ticket sk,dk;assert(ct_reshape(s,c,h,w)&&ct_reshape(d,c,h,w));assert(ct_acquire(s,1,&sk)&&ct_acquire(d,1,&dk));
 for(unsigned i=0;i<c*h*w;i++)assert(ct_write(s,sk,i/(h*w),(i/w)%h,i%w,values[i]));
 assert(ct_release(s,sk)&&ct_acquire(s,0,&sk));assert(ct_conv3(d,dk,s,sk,k,bias));verify(d,dk,c,h,w,bias,k);
 assert(ct_release(s,sk)&&ct_release(d,dk));
}
static atomic_uint ready,go;
typedef struct {concurrent_tensor*d,*s;to_ticket dk,sk;int ok;} task;
static void*work(void*v){task*t=v;atomic_fetch_add(&ready,1);while(!atomic_load(&go)){}t->ok=ct_conv3(t->d,t->dk,t->s,t->sk,(ct_kernel3){{0,0,0,0,1,0,0,0,0}},0);return 0;}
int main(void){concurrent_tensor a,b;assert(ct_init(&a,1,UINT32_MAX)&&ct_init(&b,2,UINT32_MAX));unsigned cases=0;
 ct_kernel3 asymmetric={{1,-2,3,4,-5,6,-7,8,9}};
 for(unsigned m=0;m<512;m++){for(unsigned i=0;i<9;i++)values[i]=(m>>i)&1u;run_case(&a,&b,1,3,3,asymmetric,-3);cases++;}
 for(unsigned i=0;i<384;i++){
  unsigned c=1+(i%4),h=1+((i/4)%8),w=1+((i/32)%12);ct_kernel3 k;
  for(unsigned j=0;j<9;j++)k.weight[j]=(int8_t)((int)(random_u()>>24)-128);
  for(unsigned j=0;j<c*h*w;j++)values[j]=(int8_t)((int)(random_u()>>24)-128);
  int bias=(int)(random_u()%2001u)-1000;run_case(&a,&b,c,h,w,k,bias);cases++;
 }
 for(unsigned i=0;i<TO_CAPACITY;i++)values[i]=-128;
 run_case(&a,&b,16,64,64,(ct_kernel3){{-128,-128,-128,-128,-128,-128,-128,-128,-128}},1000000);cases++;
 run_case(&a,&b,16,64,64,(ct_kernel3){{127,127,127,127,127,127,127,127,127}},-1000000);cases++;
 to_ticket ak,bk;assert(ct_reshape(&a,1,2,3)&&ct_reshape(&b,1,3,2));assert(ct_acquire(&a,1,&ak)&&ct_acquire(&b,1,&bk));assert(ct_fill(&b,bk,0,6,42));
 assert(!ct_conv3(&b,bk,&a,ak,asymmetric,0));assert(!ct_conv3(&a,ak,&a,ak,asymmetric,0));assert(ct_release(&a,ak));to_ticket stale=ak;
 assert(ct_reshape(&a,1,3,2)&&ct_acquire(&a,0,&ak));assert(!ct_conv3(&b,bk,&a,stale,asymmetric,0));assert(!ct_conv3(&b,bk,&a,ak,asymmetric,1000001));assert(!ct_conv3(&b,bk,&a,ak,asymmetric,-1000001));assert(!ct_conv3(&a,ak,&b,bk,asymmetric,0));
 for(unsigned i=0;i<6;i++){int v;assert(ct_read(&b,bk,0,i/2,i%2,&v)&&v==42);assert(ct_read(&a,ak,0,i/2,i%2,&v)&&v==0);}
 assert(ct_close(&a)&&ct_close(&b));assert(ct_conv3(&b,bk,&a,ak,asymmetric,0));assert(ct_release(&a,ak)&&ct_release(&b,bk));assert(ct_drained(&a)&&ct_drained(&b));assert(!ct_conv3(&b,bk,&a,ak,asymmetric,0));
 for(unsigned i=0;i<128;i++){
  assert(ct_init(&a,3+i*2,8)&&ct_init(&b,4+i*2,8));assert(ct_reshape(&a,1,4,4)&&ct_reshape(&b,1,4,4));assert(ct_acquire(&a,1,&ak)&&ct_acquire(&b,1,&bk));assert(ct_fill(&a,ak,0,16,7)&&ct_fill(&b,bk,0,16,-9));
  task x={&a,&b,ak,bk,0},y={&b,&a,bk,ak,0};pthread_t t,u;atomic_store(&ready,0);atomic_store(&go,0);assert(!pthread_create(&t,0,work,&x)&&!pthread_create(&u,0,work,&y));while(atomic_load(&ready)!=2){}atomic_store(&go,1);assert(!pthread_join(t,0)&&!pthread_join(u,0)&&x.ok&&y.ok);
  int v;assert(ct_read(&a,ak,0,0,0,&v)&&(v==7||v==-9));for(unsigned j=0;j<16;j++){int q;assert(ct_read(&a,ak,0,j/4,j%4,&q)&&q==v);assert(ct_read(&b,bk,0,j/4,j%4,&q)&&q==v);}assert(ct_release(&a,ak)&&ct_release(&b,bk));
 }
 printf("convolution_cases=%u oracle_cells=%u rejection_controls=7 unchanged_cells=12 opposing_races=128 threads=256 race_cells=4096 PASS\n",cases,checks);
}
