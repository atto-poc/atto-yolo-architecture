#include "tensor_concurrent.h"
#include <pthread.h>
#include <assert.h>
#include <sched.h>
#include <stdio.h>
static atomic_uint gate,arrived;
static void wait_start(void){atomic_fetch_add(&arrived,1);while(!atomic_load(&gate))sched_yield();}
static void start(unsigned n){while(atomic_load(&arrived)!=n)sched_yield();atomic_store(&gate,1);}
static void reset(void){atomic_store(&gate,0);atomic_store(&arrived,0);}
typedef struct {concurrent_tensor*t;int write,ok;to_ticket k;} task;
static void*acquire(void*p){task*a=p;wait_start();a->ok=ct_acquire(a->t,a->write,&a->k);return 0;}
static void*close_pool(void*p){wait_start();assert(ct_close(p));return 0;}
static void*release(void*p){task*a=p;wait_start();a->ok=ct_release(a->t,a->k);return 0;}
static void*read_cell(void*p){task*a=p;int v=999;wait_start();a->ok=ct_read(a->t,a->k,0,0,0,&v);assert(a->ok?v==42:v==999);return 0;}
static void*reshape(void*p){task*a=p;wait_start();a->ok=ct_reshape(a->t,1,1,1);return 0;}
int main(void){unsigned wins=0,readwins=0,closedwins=0,reshapewins=0;
 for(unsigned i=0;i<128;i++){
  concurrent_tensor t;assert(ct_init(&t,i+1,64));assert(ct_reshape(&t,1,1,1));assert(!ct_drained(&t));
  pthread_t th[6];task a[6];reset();for(unsigned j=0;j<6;j++){a[j]=(task){&t,j>=4,0,{99,99}};assert(!pthread_create(th+j,0,acquire,a+j));}start(6);
  unsigned r=0,w=0;for(unsigned j=0;j<6;j++){assert(!pthread_join(th[j],0));if(a[j].ok){if(a[j].write)w++;else r++;}else assert(a[j].k.owner==99&&a[j].k.serial==99);}
  assert((w==1&&r==0)||(w==0&&r==4));assert(!ct_reshape(&t,1,1,1));wins+=r+w;
  for(unsigned j=0;j<6;j++)if(a[j].ok){assert(ct_release(&t,a[j].k));assert(!ct_release(&t,a[j].k));}
  to_ticket k;assert(ct_acquire(&t,1,&k));assert(ct_write(&t,k,0,0,0,42));
  reset();task rd={&t,0,0,k},rel={&t,0,0,k};assert(!pthread_create(th,0,read_cell,&rd));assert(!pthread_create(th+1,0,release,&rel));start(2);assert(!pthread_join(th[0],0));assert(!pthread_join(th[1],0));assert(rel.ok);readwins+=rd.ok;
  assert(ct_acquire(&t,1,&k));reset();task rs={&t,0,0,{0,0}},rl={&t,0,0,k};assert(!pthread_create(th,0,reshape,&rs));assert(!pthread_create(th+1,0,release,&rl));start(2);assert(!pthread_join(th[0],0));assert(!pthread_join(th[1],0));assert(rl.ok);reshapewins+=rs.ok;
  reset();task last={&t,1,0,{99,99}};assert(!pthread_create(th,0,acquire,&last));assert(!pthread_create(th+1,0,close_pool,&t));start(2);assert(!pthread_join(th[0],0));assert(!pthread_join(th[1],0));assert(!ct_acquire(&t,0,&k));assert(!ct_reshape(&t,1,1,1));
  if(last.ok){closedwins++;assert(!ct_drained(&t));assert(ct_write(&t,last.k,0,0,0,42));assert(ct_release(&t,last.k));}else assert(last.k.owner==99);
  assert(ct_drained(&t));assert(!ct_acquire(&t,1,&k));assert(!ct_reshape(&t,1,1,1));assert(ct_close(&t));assert(ct_drained(&t));
 }
 printf("scenarios=512 threads=1536 acquisition_winners=%u read_before_release=%u reshape_after_release=%u admit_before_close=%u PASS\n",wins,readwins,reshapewins,closedwins);
}
