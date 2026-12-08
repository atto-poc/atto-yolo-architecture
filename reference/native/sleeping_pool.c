#define _POSIX_C_SOURCE 200809L
#include "sleeping_pool.h"
#include <stdlib.h>
#include <errno.h>
#include <time.h>
/* POSIX failures on initialized synchronization objects are fatal contract errors. */
static void check(int rc){if(rc)abort();}
static void lock(sleeping_pool*p){check(pthread_mutex_lock(&p->gate));}
static void unlock(sleeping_pool*p){check(pthread_mutex_unlock(&p->gate));}
static void notify(sleeping_pool*p){check(pthread_cond_broadcast(&p->changed));}
static int init(sleeping_pool*p,uint32_t base,unsigned slots,unsigned workers,unsigned budget,uint32_t ceiling,unsigned mono){
 if(!p||!wp_init(&p->core,base,slots,workers,budget,ceiling))return 0;
 if(pthread_mutex_init(&p->gate,0))return 0;
 pthread_condattr_t attr;
 if(pthread_condattr_init(&attr)){check(pthread_mutex_destroy(&p->gate));return 0;}
 int rc=mono?pthread_condattr_setclock(&attr,CLOCK_MONOTONIC):0;
 if(!rc)rc=pthread_cond_init(&p->changed,&attr);
 check(pthread_condattr_destroy(&attr));
 if(rc){check(pthread_mutex_destroy(&p->gate));return 0;}
 p->waiters=0;p->monotonic=mono;p->timer_active=0;
 if(mono&&!wp_enable_clock(&p->core,sp_monotonic_now))abort();
 return 1;
}
int sp_init(sleeping_pool*p,uint32_t b,unsigned s,unsigned w,unsigned c,uint32_t g){return init(p,b,s,w,c,g,0);}
int sp_init_monotonic(sleeping_pool*p,uint32_t b,unsigned s,unsigned w,unsigned c,uint32_t g){return init(p,b,s,w,c,g,1);}
uint64_t sp_monotonic_now(void){
 struct timespec t;check(clock_gettime(CLOCK_MONOTONIC,&t));
 if(t.tv_sec<0||t.tv_nsec<0||t.tv_nsec>=1000000000L)abort();
 uint64_t sec=(uint64_t)t.tv_sec,ns=(uint64_t)t.tv_nsec;
 if(sec>(UINT64_MAX-ns)/1000000000u)return UINT64_MAX;
 return sec*1000000000u+ns;
}
int sp_run_timer(sleeping_pool*p){
 if(!p)return 0;
 lock(p);if(!p->monotonic||p->timer_active){unlock(p);return 0;}p->timer_active=1;
 for(;;){
  uint64_t next=0;int found=wp_clock_poll(&p->core,&next);
  wp_counts c=wp_snapshot(&p->core);notify(p);
  if(c.mode==WP_ABORT||(c.mode==WP_DRAIN&&!c.queued&&!c.active))break;
  int rc;
  if(found){
   _Static_assert(sizeof(time_t)>=8,"64-bit POSIX time_t required");
   struct timespec t={(time_t)(next/1000000000u),(long)(next%1000000000u)};
   rc=pthread_cond_timedwait(&p->changed,&p->gate,&t);
  }else rc=pthread_cond_wait(&p->changed,&p->gate);
  if(rc!=ETIMEDOUT)check(rc);
 }
 p->timer_active=0;notify(p);unlock(p);return 1;
}
int sp_destroy(sleeping_pool*p){if(!p)return 0;lock(p);wp_counts c=wp_snapshot(&p->core);int ok=c.mode!=WP_OPEN&&!c.occupied&&!p->waiters&&!p->timer_active;unlock(p);if(!ok)return 0;check(pthread_cond_destroy(&p->changed));check(pthread_mutex_destroy(&p->gate));return 1;}
#define WRAP(name,args,call) int name args {if(!p)return 0;lock(p);int r=(call);if(r||p->monotonic)notify(p);unlock(p);return r;}
WRAP(sp_admit,(sleeping_pool*p,uint32_t image,int limit,slot_ticket*t),wp_admit(&p->core,image,limit,t))
WRAP(sp_admit_until,(sleeping_pool*p,uint32_t image,int limit,uint64_t d,slot_ticket*t),wp_admit_until(&p->core,image,limit,d,t))
WRAP(sp_advance_time,(sleeping_pool*p,uint64_t n),wp_advance_time(&p->core,n))
WRAP(sp_cancel,(sleeping_pool*p,slot_ticket t),wp_cancel(&p->core,t))
WRAP(sp_release,(sleeping_pool*p,slot_ticket t),wp_release(&p->core,t))
WRAP(sp_close,(sleeping_pool*p,unsigned m),wp_close(&p->core,m))
int sp_read(sleeping_pool*p,slot_ticket t,int i){return p?wp_read(&p->core,t,i):-1;}
wp_counts sp_snapshot(sleeping_pool*p){return p?wp_snapshot(&p->core):(wp_counts){0};}
unsigned sp_waiters(sleeping_pool*p){if(!p)return 0;lock(p);unsigned n=p->waiters;unlock(p);return n;}
int sp_run_wait(sleeping_pool*p,slot_ticket*out){
 if(!p||!out)return -1;
 for(;;){
  lock(p);
  for(;;){
   wp_counts c=wp_snapshot(&p->core);
   if(c.mode==WP_ABORT||(c.mode==WP_DRAIN&&!c.queued)){unlock(p);return 0;}
   if(c.queued&&c.active<p->core.workers)break;
   p->waiters++;check(pthread_cond_wait(&p->changed,&p->gate));p->waiters--;
  }
  unlock(p);
  /* Recheck via core atomic claim; another worker or close may win. */
  int r=wp_run_next(&p->core,out);
  lock(p);notify(p);unlock(p);
  if(r)return r;
 }
}
