#include "tensor_concurrent.h"
#include <assert.h>
#include <pthread.h>
#include <string.h>
#include <stdio.h>
#include <limits.h>
static void seed(concurrent_tensor*t,to_ticket k,unsigned n,int base){for(unsigned i=0;i<n;i++)assert(ct_write(t,k,0,0,i,base+(int)i));}
static void compare(concurrent_tensor*t,to_ticket k,const int8_t*expected,unsigned n){for(unsigned i=0;i<n;i++){int v=999;assert(ct_read(t,k,0,0,i,&v)&&v==expected[i]);}}
typedef struct {concurrent_tensor*d,*s;to_ticket dk,sk;int rc;} task;
static atomic_uint ready,go;
static void*run(void*v){task*t=v;atomic_fetch_add(&ready,1);while(!atomic_load(&go)){}t->rc=ct_copy(t->d,t->dk,0,t->s,t->sk,0,16);return 0;}
int main(void){unsigned cases=0,accepted=0,rejected=0,cells=0;
 concurrent_tensor a,b;to_ticket ak,bk;assert(ct_init(&a,1,UINT32_MAX)&&ct_init(&b,2,UINT32_MAX));
 for(unsigned n=1;n<=16;n++){
  assert(ct_reshape(&a,1,1,n)&&ct_reshape(&b,1,1,n));assert(ct_acquire(&a,1,&ak)&&ct_acquire(&b,1,&bk));
  for(unsigned d=0;d<=n+1;d++)for(unsigned s=0;s<=n+1;s++)for(unsigned len=0;len<=n+1;len++){
   int8_t e[16],f[16];for(unsigned i=0;i<n;i++){e[i]=(int8_t)((int)i-8);f[i]=(int8_t)(40+i);}
   seed(&a,ak,n,-8);seed(&b,bk,n,40);int ok=d<=n&&s<=n&&len<=n-d&&len<=n-s;
   if(ok)memmove(e+d,e+s,len);
   assert(ct_move(&a,ak,d,s,len)==ok);compare(&a,ak,e,n);cases++;cells+=n;accepted+=ok;rejected+=!ok;
   if(ok)memcpy(f+d,e+s,len);
   assert(ct_copy(&b,bk,d,&a,ak,s,len)==ok);compare(&b,bk,f,n);cases++;cells+=n;accepted+=ok;rejected+=!ok;
   int fill=d<=n&&len<=n-d;if(fill)memset(f+d,127,len);assert(ct_fill(&b,bk,d,len,127)==fill);compare(&b,bk,f,n);cases++;cells+=n;accepted+=fill;rejected+=!fill;
  }
  assert(ct_release(&a,ak)&&ct_release(&b,bk));
 }
 assert(ct_reshape(&a,1,1,16)&&ct_reshape(&b,1,1,16));assert(ct_acquire(&a,1,&ak)&&ct_acquire(&b,1,&bk));seed(&a,ak,16,0);seed(&b,bk,16,40);
 to_ticket stale=ak;assert(ct_release(&a,ak));assert(ct_acquire(&a,0,&ak));int8_t expect[16];for(int i=0;i<16;i++)expect[i]=i;
 assert(!ct_fill(&a,ak,0,16,1));assert(!ct_move(&a,ak,0,1,15));assert(!ct_copy(&a,ak,0,&b,bk,0,16));assert(!ct_copy(&b,bk,0,&a,stale,0,16));assert(!ct_copy(&b,bk,0,&b,bk,0,16));assert(!ct_fill(&b,bk,UINT_MAX,1,1));assert(!ct_fill(&b,bk,0,UINT_MAX,1));assert(!ct_fill(&b,bk,0,16,128));assert(!ct_move(&b,bk,0,UINT_MAX,1));compare(&a,ak,expect,16);
 assert(ct_copy(&b,bk,0,&a,ak,0,16));compare(&b,bk,expect,16);assert(ct_close(&a)&&ct_close(&b));assert(ct_copy(&b,bk,0,&a,ak,0,16));assert(ct_release(&a,ak)&&ct_release(&b,bk));assert(ct_drained(&a)&&ct_drained(&b));assert(!ct_copy(&b,bk,0,&a,ak,0,0));
 assert(ct_init(&a,515,16)&&ct_init(&b,516,16));assert(ct_reshape(&a,16,64,64)&&ct_reshape(&b,16,64,64));assert(ct_acquire(&a,1,&ak)&&ct_acquire(&b,1,&bk));
 assert(ct_fill(&a,ak,0,65536,-128));assert(ct_fill(&a,ak,65535,1,127));assert(ct_copy(&b,bk,0,&a,ak,0,65536));assert(ct_move(&b,bk,1,0,65535));
 for(unsigned i=0;i<65536;i++){int v;assert(ct_read(&b,bk,i/4096,(i/64)%64,i%64,&v)&&v==-128);}
 assert(ct_fill(&b,bk,65536,0,0));assert(!ct_fill(&b,bk,65536,1,0));assert(ct_release(&a,ak)&&ct_release(&b,bk));
 for(unsigned i=0;i<256;i++){
  assert(ct_init(&a,3+2*i,16)&&ct_init(&b,4+2*i,16));assert(ct_reshape(&a,1,1,16)&&ct_reshape(&b,1,1,16));assert(ct_acquire(&a,1,&ak)&&ct_acquire(&b,1,&bk));assert(ct_fill(&a,ak,0,16,1)&&ct_fill(&b,bk,0,16,2));
  task x={&a,&b,ak,bk,0},y={&b,&a,bk,ak,0};pthread_t u,v;atomic_store(&ready,0);atomic_store(&go,0);assert(!pthread_create(&u,0,run,&x)&&!pthread_create(&v,0,run,&y));while(atomic_load(&ready)!=2){}atomic_store(&go,1);assert(!pthread_join(u,0)&&!pthread_join(v,0)&&x.rc&&y.rc);
  int q;assert(ct_read(&a,ak,0,0,0,&q)&&(q==1||q==2));memset(expect,q,16);compare(&a,ak,expect,16);compare(&b,bk,expect,16);assert(ct_release(&a,ak)&&ct_release(&b,bk));
 }
 printf("bulk_cases=%u accepted=%u rejected=%u cell_checks=%u full_capacity_checks=65536 opposite_copy_races=256 threads=512 PASS\n",cases,accepted,rejected,cells);
}
