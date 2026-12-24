#ifndef RESULT_SLOT_H
#define RESULT_SLOT_H
#include <stdint.h>
/* Serialized calls only. Owner ID must be unique for each slot incarnation.
 * Never reinitialize an exposed slot with the same owner ID. No device fence implied. */
enum slot_phase { IDLE, QUEUED, RUNNING, CANCELLING, READY };
typedef struct { uint32_t owner, generation; } slot_ticket;
typedef struct { uint32_t owner, generation, ceiling, image; int phase, limit, count; int result[16]; } result_slot;
int slot_init(result_slot *s, uint32_t owner, uint32_t ceiling);
int slot_admit(result_slot *s,uint32_t image,int limit,slot_ticket *out);
int slot_dispatch(result_slot *s,slot_ticket t);
int slot_cancel(result_slot *s,slot_ticket t);
int slot_complete(result_slot *s,slot_ticket t);
int slot_ack(result_slot *s,slot_ticket t);
int slot_read(const result_slot *s,slot_ticket t,int index);
int slot_release(result_slot *s,slot_ticket t);
#endif
