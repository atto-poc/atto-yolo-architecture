#include "tensor_concurrent.h"
#include <assert.h>
#include <stdio.h>
#include <pthread.h>
static int8_t expected[TO_CAPACITY];
static unsigned long cells;
static int val(unsigned z,unsigned y,unsigned x){return (int)((z*37+y*17+x*11)%256)-128;}
static void verify(concurrent_tensor*t,to_ticket k,unsigned c,unsigned h,unsigned w){
 for(unsigned z=0;z<c;z++)for(unsigned y=0;y<h;y++)for(unsigned x=0;x<w;x++){
  int v=999;assert(ct_read(t,k,z,y,x,&v)&&v==expected[(z*h+y)*w+x]);cells++;
 }
}
static void seed(concurrent_tensor*t,to_ticket k,unsigned c,unsigned h,unsigned w){
 for(unsigned z=0;z<c;z++)for(unsigned y=0;y<h;y++)for(unsigned x=0;x<w;x++)assert(ct_write(t,k,z,y,x,val(z,y,x)));
}
static atomic_uint ready,go;
typedef struct {concurrent_tensor*d,*s;to_ticket dk,sk;int up,ok;} task;
static void*run(void*v){task*t=v;atomic_fetch_add(&ready,1);while(!atomic_load(&go)){}t->ok=t->up?ct_up2(t->d,t->dk,t->s,t->sk):ct_pool2(t->d,t->dk,t->s,t->sk);return 0;}
int main(void){
 concurrent_tensor a,b;assert(ct_init(&a,1,UINT32_MAX)&&ct_init(&b,2,UINT32_MAX));to_ticket ak,bk;unsigned pools=0,ups=0;
 for(unsigned c=1;c<=16;c++)for(unsigned h=2;h<=9;h++)for(unsigned w=2;w<=9;w++){
  unsigned oh=h/2,ow=w/2;assert(ct_reshape(&a,c,h,w)&&ct_reshape(&b,c,oh,ow));assert(ct_acquire(&a,1,&ak)&&ct_acquire(&b,1,&bk));seed(&a,ak,c,h,w);
  for(unsigned i=0;i<c*oh*ow;i++)expected[i]=-128;
  /* Independent scatter: ignore incomplete edge cells, accumulate maxima. */
  for(unsigned z=0;z<c;z++)for(unsigned y=0;y<oh*2;y++)for(unsigned x=0;x<ow*2;x++){
   unsigned j=(z*oh+y/2)*ow+x/2;int v=val(z,y,x);if(v>expected[j])expected[j]=(int8_t)v;
  }
  assert(ct_release(&a,ak)&&ct_acquire(&a,0,&ak));assert(ct_pool2(&b,bk,&a,ak));verify(&b,bk,c,oh,ow);pools++;assert(ct_release(&a,ak)&&ct_release(&b,bk));
  assert(ct_reshape(&a,c,oh*2,ow*2)&&ct_acquire(&a,1,&ak)&&ct_acquire(&b,0,&bk));
  for(unsigned z=0;z<c;z++)for(unsigned y=0;y<oh;y++)for(unsigned x=0;x<ow;x++){
   int v;assert(ct_read(&b,bk,z,y,x,&v));for(unsigned dy=0;dy<2;dy++)for(unsigned dx=0;dx<2;dx++)expected[(z*oh*2+y*2+dy)*ow*2+x*2+dx]=(int8_t)v;
  }
  assert(ct_up2(&a,ak,&b,bk));verify(&a,ak,c,oh*2,ow*2);ups++;assert(ct_release(&a,ak)&&ct_release(&b,bk));
 }
 assert(ct_reshape(&a,16,64,64)&&ct_reshape(&b,16,32,32)&&ct_acquire(&a,1,&ak)&&ct_acquire(&b,1,&bk));assert(ct_fill(&a,ak,0,65536,-128));assert(ct_write(&a,ak,15,63,63,127));assert(ct_pool2(&b,bk,&a,ak));
 for(unsigned i=0;i<16384;i++)expected[i]=(i==16383)?127:-128;
 verify(&b,bk,16,32,32);pools++;assert(ct_up2(&a,ak,&b,bk));
 for(unsigned z=0;z<16;z++)for(unsigned y=0;y<64;y++)for(unsigned x=0;x<64;x++)expected[(z*64+y)*64+x]=(z==15&&y>=62&&x>=62)?127:-128;
 verify(&a,ak,16,64,64);ups++;assert(ct_release(&a,ak)&&ct_release(&b,bk));
 assert(ct_reshape(&a,1,3,5)&&ct_reshape(&b,1,2,1)&&ct_acquire(&a,1,&ak)&&ct_acquire(&b,1,&bk));assert(ct_fill(&b,bk,0,2,42));assert(!ct_pool2(&b,bk,&a,ak));assert(!ct_up2(&b,bk,&a,ak));assert(!ct_pool2(&a,ak,&a,ak));assert(ct_release(&a,ak));to_ticket stale=ak;assert(ct_reshape(&a,1,4,2)&&ct_acquire(&a,0,&ak));assert(!ct_pool2(&b,bk,&a,stale));assert(!ct_up2(&a,ak,&b,bk));expected[0]=expected[1]=42;verify(&b,bk,1,2,1);assert(ct_close(&a)&&ct_close(&b)&&ct_pool2(&b,bk,&a,ak));assert(ct_release(&a,ak)&&ct_release(&b,bk));assert(!ct_pool2(&b,bk,&a,ak));
 for(unsigned i=0;i<128;i++){
  assert(ct_init(&a,3+2*i,8)&&ct_init(&b,4+2*i,8));assert(ct_reshape(&a,1,4,4)&&ct_reshape(&b,1,2,2)&&ct_acquire(&a,1,&ak)&&ct_acquire(&b,1,&bk));assert(ct_fill(&a,ak,0,16,7)&&ct_fill(&b,bk,0,4,-9));
  task x={&a,&b,ak,bk,1,0},y={&b,&a,bk,ak,0,0};pthread_t t,u;atomic_store(&ready,0);atomic_store(&go,0);assert(!pthread_create(&t,0,run,&x)&&!pthread_create(&u,0,run,&y));while(atomic_load(&ready)!=2){}atomic_store(&go,1);assert(!pthread_join(t,0)&&!pthread_join(u,0)&&x.ok&&y.ok);
  int v;assert(ct_read(&a,ak,0,0,0,&v)&&(v==7||v==-9));for(unsigned j=0;j<20;j++)expected[j]=(int8_t)v;verify(&a,ak,1,4,4);verify(&b,bk,1,2,2);assert(ct_release(&a,ak)&&ct_release(&b,bk));
 }
 printf("pool_cases=%u up_cases=%u total_cell_checks=%lu opposing_races=128 threads=256 rejection_controls=6 PASS\n",pools,ups,cells);
}
