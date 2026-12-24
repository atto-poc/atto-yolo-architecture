#ifndef YOLO_WORKER_POOL_H
#define YOLO_WORKER_POOL_H
#include <stdatomic.h>
#include "result_slot.h"
#define WP_MAX_SLOTS 8u
/* Initialize before sharing; no copying/reinitializing live pools. Owner range must
 * be unique per incarnation. Logical byte credits, not RSS or physical allocation.
 * Output arguments are caller-owned, nonaliasing and valid. Serialized metadata;
 * worker compute outside lock. No fairness, device fences or crash recovery. */
enum wp_mode { WP_OPEN, WP_DRAIN, WP_ABORT };
typedef struct { atomic_uint lock; unsigned slots,workers,budget,used,active,mode,queued; unsigned order[WP_MAX_SLOTS]; uint32_t base; uint64_t (*clock_now)(void); uint64_t now, deadline[WP_MAX_SLOTS]; unsigned timed[WP_MAX_SLOTS]; result_slot s[WP_MAX_SLOTS]; } worker_pool;
typedef struct { unsigned used,active,occupied,queued,mode; } wp_counts;
int wp_init(worker_pool*,uint32_t,unsigned,unsigned,unsigned,uint32_t);
int wp_admit(worker_pool*,uint32_t,int,slot_ticket*);
/* Trusted logical clock, not wall time. Deadline is exclusive; expiry is
 * observed when wp_advance_time linearizes. READY is not expired. */
int wp_admit_until(worker_pool*,uint32_t,int,uint64_t,slot_ticket*);
int wp_advance_time(worker_pool*,uint64_t);
/* Configure only before sharing or admitting. Callback is trusted, monotonic,
 * nonblocking, never reenters the pool. Clock mode excludes manual advancement. */
int wp_enable_clock(worker_pool*,uint64_t (*)(void));
/* Refresh clock and return earliest live timed deadline, if any. */
int wp_clock_poll(worker_pool*,uint64_t*);
int wp_run(worker_pool*,slot_ticket);
/* Oldest surviving queued ticket, claimed under the same lock. Output is written
 * only on successful claim; explicit wp_run can bypass FIFO. */
int wp_run_next(worker_pool*,slot_ticket*);
/* Monotone close: drain or abort; READY results remain until explicit release. */
int wp_close(worker_pool*,unsigned mode);
int wp_cancel(worker_pool*,slot_ticket);
int wp_release(worker_pool*,slot_ticket);
int wp_read(worker_pool*,slot_ticket,int);
wp_counts wp_snapshot(worker_pool*);
#endif
