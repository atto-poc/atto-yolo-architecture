#define _POSIX_C_SOURCE 200809L
#include "sleeping_pool.h"
#include <assert.h>
#include <sched.h>
#include <stdio.h>
#include <time.h>
static atomic_uint entered,gate;
static _Atomic uint64_t fake_now;
static uint64_t fake_clock(void){return atomic_load(&fake_now);}
void wp_test_hook(void){atomic_store(&entered,1);while(atomic_load(&gate))sched_yield();}
typedef struct {worker_pool *p;slot_ticket t;int rc;} core_task;
static void *core_run(void *x){core_task *t=x;t->rc=wp_run(t->p,t->t);return 0;}
typedef struct {sleeping_pool *p;int rc;} timer_task;
static void *timer_run(void*x){timer_task*t=x;t->rc=sp_run_timer(t->p);return 0;}
static void pause_ms(void){struct timespec t={0,1000000};nanosleep(&t,0);}
int main(void){
 for(unsigned i=0;i<256;i++){
  worker_pool p;slot_ticket a,b,out={99,99};uint64_t next=0;
  atomic_store(&fake_now,10);atomic_store(&entered,0);atomic_store(&gate,0);
  assert(wp_init(&p,1,2,1,160,10));assert(wp_enable_clock(&p,fake_clock));assert(!wp_advance_time(&p,11));
  assert(!wp_admit_until(&p,i,16,10,&out)&&out.owner==99);assert(wp_admit_until(&p,i,16,11,&a));
  atomic_store(&fake_now,11);assert(!wp_run(&p,a));assert(wp_snapshot(&p).used==0);
  assert(wp_admit_until(&p,i,16,12,&a));assert(wp_admit_until(&p,i,16,20,&b));assert(wp_clock_poll(&p,&next)&&next==12);
  atomic_store(&gate,1);core_task t={&p,a,-9};pthread_t th;assert(!pthread_create(&th,0,core_run,&t));while(!atomic_load(&entered))sched_yield();
  atomic_store(&fake_now,12); /* no timer or explicit poll: settlement must sample clock */
  atomic_store(&gate,0);assert(!pthread_join(th,0)&&t.rc==2);assert(wp_read(&p,a,0)==-1);assert(wp_snapshot(&p).used==80);assert(wp_clock_poll(&p,&next)&&next==20);
  assert(wp_run(&p,b)==1);atomic_store(&fake_now,20);assert(!wp_clock_poll(&p,&next));assert(wp_read(&p,b,0)>=0);assert(wp_release(&p,b));
 }
 for(unsigned i=0;i<32;i++){
  sleeping_pool p;slot_ticket far,near;pthread_t th;timer_task t={&p,-9};assert(sp_init_monotonic(&p,10,2,1,160,10));
  assert(!sp_advance_time(&p,UINT64_MAX));uint64_t n=sp_monotonic_now();assert(!sp_admit_until(&p,i,16,n,&near));
  assert(sp_admit_until(&p,i,16,n+10000000000ull,&far));assert(!pthread_create(&th,0,timer_run,&t));
  /* Synchronize on timer ownership before inserting an earlier deadline. */
  for(;;){assert(!pthread_mutex_lock(&p.gate));unsigned active=p.timer_active;assert(!pthread_mutex_unlock(&p.gate));if(active)break;sched_yield();}
  assert(!sp_run_timer(&p));assert(sp_admit_until(&p,i,16,sp_monotonic_now()+30000000ull,&near));
  uint64_t stop=sp_monotonic_now()+2000000000ull;while(sp_snapshot(&p).queued==2&&sp_monotonic_now()<stop)pause_ms();
  wp_counts c=sp_snapshot(&p);assert(c.queued==1&&c.used==80&&c.active==0);assert(!sp_cancel(&p,near));assert(sp_cancel(&p,far));assert(sp_close(&p,WP_DRAIN));assert(!pthread_join(th,0)&&t.rc==1);assert(sp_destroy(&p));
 }
 puts("fake_clock=256 real_timer=32 worker_threads=288 PASS");
}
