#include "tensor_concurrent.h"
static void lock(concurrent_tensor*t){while(atomic_exchange_explicit(&t->gate,1,memory_order_acquire)){} }
static void unlock(concurrent_tensor*t){atomic_store_explicit(&t->gate,0,memory_order_release);}
int ct_init(concurrent_tensor*t,uint32_t id,uint32_t ceiling){if(!t||!to_init(&t->core,id,ceiling))return 0;atomic_init(&t->gate,0);t->closed=0;return 1;}
#define WRAP(name,args,body) int name args {if(!t)return 0;lock(t);int r=(body);unlock(t);return r;}
WRAP(ct_reshape,(concurrent_tensor*t,unsigned c,unsigned h,unsigned w),!t->closed&&to_reshape(&t->core,c,h,w))
WRAP(ct_acquire,(concurrent_tensor*t,int w,to_ticket*k),!t->closed&&to_acquire(&t->core,w,k))
WRAP(ct_release,(concurrent_tensor*t,to_ticket k),to_release(&t->core,k))
WRAP(ct_read,(concurrent_tensor*t,to_ticket k,unsigned c,unsigned y,unsigned x,int*v),to_read(&t->core,k,c,y,x,v))
WRAP(ct_write,(concurrent_tensor*t,to_ticket k,unsigned c,unsigned y,unsigned x,int v),to_write(&t->core,k,c,y,x,v))
int ct_close(concurrent_tensor*t){if(!t)return 0;lock(t);t->closed=1;unlock(t);return 1;}
int ct_drained(concurrent_tensor*t){if(!t)return 0;lock(t);int ok=t->closed&&!t->core.writer;for(unsigned i=0;i<TO_MAX_READERS;i++)if(t->core.readers[i])ok=0;unlock(t);return ok;}
