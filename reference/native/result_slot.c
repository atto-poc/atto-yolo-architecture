#include "result_slot.h"
int graph_infer(unsigned int,int,int*,int);
static int matches(const result_slot *s,slot_ticket t){return s&&t.owner==s->owner&&t.generation!=0&&t.generation==s->generation;}
static void clear(result_slot *s){s->count=0;s->limit=0;s->image=0;for(int i=0;i<16;i++)s->result[i]=0;s->phase=IDLE;}
int slot_init(result_slot *s,uint32_t owner,uint32_t ceiling){if(!s||!owner||!ceiling)return 0;*s=(result_slot){.owner=owner,.ceiling=ceiling};return 1;}
int slot_admit(result_slot *s,uint32_t image,int limit,slot_ticket *out){if(!s||!out||!s->owner||s->phase!=IDLE||s->generation>=s->ceiling||image>65535u||limit<0||limit>16)return 0;s->generation++;s->image=image;s->limit=limit;s->phase=QUEUED;*out=(slot_ticket){s->owner,s->generation};return 1;}
int slot_dispatch(result_slot *s,slot_ticket t){if(!matches(s,t)||s->phase!=QUEUED)return 0;s->phase=RUNNING;return 1;}
int slot_cancel(result_slot *s,slot_ticket t){if(!matches(s,t))return 0;if(s->phase==QUEUED){clear(s);return 1;}if(s->phase==RUNNING){s->phase=CANCELLING;return 1;}return 0;}
int slot_complete(result_slot *s,slot_ticket t){if(!matches(s,t)||s->phase!=RUNNING)return 0;int tmp[16];int n=graph_infer(s->image,s->limit,tmp,16);if(n<0)return 0;for(int i=0;i<n;i++)s->result[i]=tmp[i];s->count=n;s->phase=READY;return 1;}
int slot_ack(result_slot *s,slot_ticket t){if(!matches(s,t)||s->phase!=CANCELLING)return 0;clear(s);return 1;}
int slot_read(const result_slot *s,slot_ticket t,int index){if(!matches(s,t)||s->phase!=READY||index<0||index>=s->count)return -1;return s->result[index];}
int slot_release(result_slot *s,slot_ticket t){if(!matches(s,t)||s->phase!=READY)return 0;clear(s);return 1;}
