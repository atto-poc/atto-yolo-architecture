#include "worker_pool.h"
#include <assert.h>
#include <pthread.h>
#include <sched.h>
#include <stdio.h>
static atomic_uint entered,gate;
static _Thread_local int threaded;
void wp_test_hook(void){if(threaded){atomic_store_explicit(&entered,1,memory_order_release);while(atomic_load_explicit(&gate,memory_order_acquire))sched_yield();}}
typedef struct {worker_pool *p;slot_ticket t;int rc;} task;
static void *run(void *arg){task *a=arg;threaded=1;a->rc=wp_run(a->p,a->t);return 0;}
static void counts(worker_pool*p,unsigned used,unsigned active,unsigned occupied,unsigned queued){wp_counts c=wp_snapshot(p);assert(c.used==used&&c.active==active&&c.occupied==occupied&&c.queued==queued);}
int main(void){
 for(unsigned i=0;i<256;i++){
  worker_pool p;slot_ticket a,b,c,o={999,999};assert(wp_init(&p,1,3,1,240,8));assert(wp_advance_time(&p,10));
  assert(!wp_admit_until(&p,i,16,10,&o)&&o.owner==999);assert(!wp_advance_time(&p,9));
  assert(wp_admit_until(&p,i,16,11,&a));assert(wp_admit_until(&p,i,8,11,&b));assert(wp_admit_until(&p,i,0,12,&c));
  atomic_store(&entered,0);atomic_store(&gate,1);task t={&p,a,-9};pthread_t th;assert(!pthread_create(&th,0,run,&t));while(!atomic_load_explicit(&entered,memory_order_acquire))sched_yield();
  counts(&p,144,1,3,2);assert(wp_advance_time(&p,11));counts(&p,96,1,2,1);assert(wp_read(&p,a,0)==-1);assert(!wp_release(&p,a));assert(!wp_run(&p,b));assert(!wp_advance_time(&p,10));
  assert(wp_admit(&p,i,8,&o)&&o.owner==b.owner&&o.generation==b.generation+1);assert(!wp_cancel(&p,b));
  atomic_store_explicit(&gate,0,memory_order_release);assert(!pthread_join(th,0)&&t.rc==2);counts(&p,64,0,2,2);
  assert(wp_advance_time(&p,12));counts(&p,48,0,1,1);assert(wp_run(&p,o)==1);assert(wp_advance_time(&p,UINT64_MAX));counts(&p,48,0,1,0);assert(wp_read(&p,o,0)>=0);assert(wp_release(&p,o));counts(&p,0,0,0,0);assert(!wp_admit_until(&p,i,0,UINT64_MAX,&a));
 }
 for(unsigned i=0;i<256;i++){
  worker_pool p;slot_ticket a,b;assert(wp_init(&p,10,2,1,160,4));assert(wp_admit_until(&p,i,16,1,&a));assert(wp_run(&p,a)==1);int first=wp_read(&p,a,0);assert(first>=0);assert(wp_admit_until(&p,i,0,1,&b));assert(wp_close(&p,WP_DRAIN));assert(wp_advance_time(&p,1));counts(&p,80,0,1,0);assert(wp_read(&p,a,0)==first);assert(!wp_run(&p,b));assert(wp_release(&p,a));counts(&p,0,0,0,0);
 }
 puts("expiry_during_work=256 ready_retention_during_drain=256 worker_threads=256 PASS");
}
