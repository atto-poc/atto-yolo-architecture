#include "worker_pool.h"
int graph_infer(unsigned int,int,int*,int);
#ifdef WP_TEST_HOOK
void wp_test_hook(void);
#endif
static void lock(worker_pool *p){while(atomic_exchange_explicit(&p->lock,1,memory_order_acquire)){} }
static void unlock(worker_pool *p){atomic_store_explicit(&p->lock,0,memory_order_release);}
static unsigned charge(int limit){return 16u+4u*(unsigned)limit;}
static result_slot *find(worker_pool *p,slot_ticket t){if(t.owner<p->base||t.owner-p->base>=p->slots)return 0;result_slot *s=&p->s[t.owner-p->base];return t.generation&&t.generation==s->generation?s:0;}
static void dequeue(worker_pool *p,unsigned i){
 for(unsigned j=0;j<p->queued;j++)if(p->order[j]==i){
  for(unsigned k=j+1;k<p->queued;k++)p->order[k-1]=p->order[k];
  p->queued--;return;
 }
}
int wp_init(worker_pool *p,uint32_t base,unsigned slots,unsigned workers,unsigned budget,uint32_t ceiling){
 if(!p||!base||!slots||slots>WP_MAX_SLOTS||!workers||workers>slots||budget<16||!ceiling||base>UINT32_MAX-(slots-1))return 0;
 atomic_init(&p->lock,0);p->base=base;p->slots=slots;p->workers=workers;p->budget=budget;p->used=0;p->active=0;p->mode=WP_OPEN;p->queued=0;p->now=0;p->clock_now=0;
 for(unsigned i=0;i<slots;i++){slot_init(&p->s[i],base+i,ceiling);p->timed[i]=0;p->deadline[i]=0;}
 return 1;
}
static void refresh(worker_pool *p);
static int admit(worker_pool *p,uint32_t image,int limit,unsigned timed,uint64_t deadline,slot_ticket *out){
 if(!p||!out||image>65535u||limit<0||limit>16)return 0;
 lock(p);refresh(p);unsigned cost=charge(limit);if(p->mode!=WP_OPEN||(timed&&deadline<=p->now)||cost>p->budget-p->used){unlock(p);return 0;}
 for(unsigned i=0;i<p->slots;i++)if(slot_admit(&p->s[i],image,limit,out)){p->timed[i]=timed;p->deadline[i]=deadline;p->order[p->queued++]=i;p->used+=cost;unlock(p);return 1;}
 unlock(p);return 0;
}
int wp_admit(worker_pool *p,uint32_t image,int limit,slot_ticket *out){return admit(p,image,limit,0,0,out);}
int wp_admit_until(worker_pool *p,uint32_t image,int limit,uint64_t deadline,slot_ticket *out){return admit(p,image,limit,1,deadline,out);}
static void advance_locked(worker_pool *p,uint64_t now){
 p->now=now;
 for(unsigned i=0;i<p->slots;i++){
  result_slot *s=&p->s[i];if(!p->timed[i]||p->deadline[i]>now)continue;
  slot_ticket t={s->owner,s->generation};
  if(s->phase==QUEUED){unsigned cost=charge(s->limit);if(slot_cancel(s,t)){dequeue(p,i);p->used-=cost;}}
  else if(s->phase==RUNNING)slot_cancel(s,t);
 }
}
static void refresh(worker_pool *p){if(p->clock_now){uint64_t n=p->clock_now();if(n>=p->now)advance_locked(p,n);}}
int wp_enable_clock(worker_pool *p,uint64_t (*clock_now)(void)){
 if(!p||!clock_now)return 0;
 lock(p);if(p->clock_now||p->now||p->used||p->mode!=WP_OPEN){unlock(p);return 0;}
 p->clock_now=clock_now;refresh(p);unlock(p);return 1;
}
int wp_advance_time(worker_pool *p,uint64_t now){
 if(!p)return 0;
 lock(p);if(p->clock_now||now<p->now){unlock(p);return 0;}advance_locked(p,now);unlock(p);return 1;
}
int wp_clock_poll(worker_pool *p,uint64_t *next){
 if(!p||!next)return 0;
 lock(p);if(!p->clock_now){unlock(p);return 0;}refresh(p);
 int found=0;uint64_t best=0;
 for(unsigned i=0;i<p->slots;i++)if(p->timed[i]&&(p->s[i].phase==QUEUED||p->s[i].phase==RUNNING)){
  if(!found||p->deadline[i]<best){best=p->deadline[i];found=1;}
 }
 if(found)*next=best;
 unlock(p);return found;
}
int wp_cancel(worker_pool *p,slot_ticket t){if(!p)return 0;lock(p);result_slot *s=find(p,t);int ok=0;if(s){int queued=s->phase==QUEUED;unsigned cost=charge(s->limit);ok=slot_cancel(s,t);if(ok&&queued){dequeue(p,t.owner-p->base);p->used-=cost;}}unlock(p);return ok;}
int wp_release(worker_pool *p,slot_ticket t){if(!p)return 0;lock(p);result_slot *s=find(p,t);int ok=0;if(s){unsigned cost=charge(s->limit);ok=slot_release(s,t);if(ok)p->used-=cost;}unlock(p);return ok;}
int wp_read(worker_pool *p,slot_ticket t,int i){if(!p)return -1;lock(p);int v=slot_read(find(p,t),t,i);unlock(p);return v;}
wp_counts wp_snapshot(worker_pool *p){wp_counts c={0};if(!p)return c;lock(p);c.used=p->used;c.active=p->active;c.queued=p->queued;c.mode=p->mode;for(unsigned i=0;i<p->slots;i++)c.occupied+=p->s[i].phase!=IDLE;unlock(p);return c;}
/* Return 1 published, 2 cancelled/retired, 0 rejected, -1 internal failure. */
static int run_claimed(worker_pool *p,slot_ticket t,result_slot *s){
 dequeue(p,t.owner-p->base);p->active++;uint32_t image=s->image;int limit=s->limit;unlock(p);
#ifdef WP_TEST_HOOK
 wp_test_hook();
#endif
 int tmp[16];int n=graph_infer(image,limit,tmp,16);
 lock(p);refresh(p);s=find(p,t);if(!s||(s->phase!=RUNNING&&s->phase!=CANCELLING)){unlock(p);return -1;}
 p->active--;
 if(s->phase==CANCELLING||n<0||n>limit){int cancelled=s->phase==CANCELLING;unsigned cost=charge(s->limit);if(!cancelled)slot_cancel(s,t);slot_ack(s,t);p->used-=cost;unlock(p);return cancelled?2:-1;}
 for(int i=0;i<n;i++)s->result[i]=tmp[i];
 s->count=n;s->phase=READY;unlock(p);return 1;
}

int wp_run(worker_pool *p,slot_ticket t){
 if(!p)return 0;
 lock(p);refresh(p);result_slot *s=find(p,t);
 if(p->mode==WP_ABORT||!s||p->active>=p->workers||!slot_dispatch(s,t)){unlock(p);return 0;}
 return run_claimed(p,t,s);
}
int wp_run_next(worker_pool *p,slot_ticket *out){
 if(!p||!out)return 0;
 lock(p);refresh(p);
 if(p->mode==WP_ABORT||!p->queued||p->active>=p->workers){unlock(p);return 0;}
 result_slot *s=&p->s[p->order[0]];slot_ticket t={s->owner,s->generation};
 if(!slot_dispatch(s,t)){unlock(p);return -1;}
 *out=t;return run_claimed(p,t,s);
}
int wp_close(worker_pool *p,unsigned mode){
 if(!p||(mode!=WP_DRAIN&&mode!=WP_ABORT))return 0;
 lock(p);
 if(mode<p->mode){unlock(p);return 0;}
 p->mode=mode;
 if(mode==WP_ABORT){
  for(unsigned i=0;i<p->slots;i++){
   result_slot *s=&p->s[i];slot_ticket t={s->owner,s->generation};
   if(s->phase==QUEUED){unsigned cost=charge(s->limit);if(slot_cancel(s,t)){p->used-=cost;dequeue(p,i);}}
   else if(s->phase==RUNNING)slot_cancel(s,t);
  }
 }
 unlock(p);return 1;
}
