#include "sleeping_pool.h"
#include <assert.h>
#include <sched.h>
#include <stdio.h>
static atomic_uint entered,gate;
void wp_test_hook(void){atomic_fetch_add(&entered,1);while(atomic_load(&gate))sched_yield();}
typedef struct {sleeping_pool*p;slot_ticket t;int r;} task;
static void*run(void*x){task*t=x;t->r=sp_run_wait(t->p,&t->t);return 0;}
static void waitn(sleeping_pool*p,unsigned n){while(sp_waiters(p)<n)sched_yield();}
static void start(task*t,sleeping_pool*p,pthread_t*th){*t=(task){p,{999,999},-9};assert(!pthread_create(th,0,run,t));}
static void join(pthread_t th,task*t,int r){assert(!pthread_join(th,0));assert(t->r==r);}
int main(void){
 for(unsigned i=0;i<128;i++){
  sleeping_pool p;slot_ticket a,b;task x,y;pthread_t u,v;
  assert(sp_init(&p,1,2,1,160,10));assert(!sp_destroy(&p));atomic_store(&gate,1);atomic_store(&entered,0);
  start(&x,&p,&u);start(&y,&p,&v);waitn(&p,2);
  assert(sp_admit(&p,i,16,&a));while(!atomic_load(&entered))sched_yield();
  assert(sp_admit(&p,i,16,&b));waitn(&p,1);assert(sp_close(&p,WP_DRAIN));assert(!sp_admit(&p,i,0,&a));
  atomic_store(&gate,0);join(u,&x,1);join(v,&y,1);assert(x.t.owner!=y.t.owner);assert(sp_read(&p,x.t,0)>=0);assert(sp_read(&p,y.t,0)>=0);
  assert(!sp_destroy(&p));assert(sp_release(&p,x.t));assert(sp_release(&p,y.t));assert(sp_run_wait(&p,&a)==0);assert(sp_destroy(&p));
 }
 for(unsigned i=0;i<128;i++){
  sleeping_pool p;slot_ticket a,b;task x,y;pthread_t u,v;
  assert(sp_init(&p,3,2,1,160,10));atomic_store(&gate,1);atomic_store(&entered,0);assert(sp_admit_until(&p,i,16,1,&a));
  start(&x,&p,&u);while(!atomic_load(&entered))sched_yield();start(&y,&p,&v);waitn(&p,1);
  assert(sp_admit_until(&p,i,16,1,&b));assert(sp_advance_time(&p,1));assert(sp_snapshot(&p).active==1&&sp_snapshot(&p).used==80);assert(sp_close(&p,WP_ABORT));join(v,&y,0);assert(y.t.owner==999);assert(!sp_destroy(&p));
  atomic_store(&gate,0);join(u,&x,2);assert(sp_snapshot(&p).used==0);assert(sp_read(&p,a,0)==-1);assert(sp_destroy(&p));
 }
 for(unsigned i=0;i<128;i++){
  sleeping_pool p;slot_ticket a;task x;pthread_t u;assert(sp_init(&p,5,1,1,80,10));atomic_store(&gate,0);atomic_store(&entered,0);
  start(&x,&p,&u);assert(sp_admit(&p,i,16,&a));join(u,&x,1);assert(x.t.owner==a.owner&&x.t.generation==a.generation);assert(sp_release(&p,a));assert(sp_close(&p,WP_DRAIN));assert(sp_destroy(&p));
 }
 printf("drain=128 abort_expiry=128 admission_race=128 threads=640 PASS\n");
}
