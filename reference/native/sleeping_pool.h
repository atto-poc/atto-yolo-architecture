#ifndef YOLO_SLEEPING_POOL_H
#define YOLO_SLEEPING_POOL_H
#include <pthread.h>
#include "worker_pool.h"
/* POSIX adapter. Initialize before sharing; only adapter APIs may access core.
 * Cancellation is cooperative via sp_cancel/sp_close, not pthread_cancel.
 * Destroy only after close, all calls/workers joined, and results released. */
typedef struct { pthread_mutex_t gate; pthread_cond_t changed; worker_pool core; unsigned waiters,monotonic,timer_active; } sleeping_pool;
int sp_init(sleeping_pool*,uint32_t,unsigned,unsigned,unsigned,uint32_t);
/* Monotonic nanoseconds. In clock mode manual time updates are rejected.
 * Run one timer caller to expire idle queued/running work. Admission, claim
 * and settlement also sample the clock under the core lock. */
uint64_t sp_monotonic_now(void);
int sp_init_monotonic(sleeping_pool*,uint32_t,unsigned,unsigned,unsigned,uint32_t);
int sp_run_timer(sleeping_pool*);
int sp_destroy(sleeping_pool*);
int sp_admit(sleeping_pool*,uint32_t,int,slot_ticket*);
int sp_admit_until(sleeping_pool*,uint32_t,int,uint64_t,slot_ticket*);
int sp_advance_time(sleeping_pool*,uint64_t);
int sp_cancel(sleeping_pool*,slot_ticket);
int sp_release(sleeping_pool*,slot_ticket);
int sp_read(sleeping_pool*,slot_ticket,int);
int sp_close(sleeping_pool*,unsigned);
wp_counts sp_snapshot(sleeping_pool*);
unsigned sp_waiters(sleeping_pool*);
/* 1 published, 2 cancelled, 0 closed/no further work, -1 failure.
 * Ticket output changes only if work was claimed. */
int sp_run_wait(sleeping_pool*,slot_ticket*);
#endif
