#ifndef ATTO_TENSOR_OWNER_H
#define ATTO_TENSOR_OWNER_H
#include <stdint.h>
#define TO_CAPACITY 65536u
#define TO_MAX_READERS 4u
/* Serialized reference: caller owns this object, must not copy/reinitialize live
 * owners, and assigns a unique nonzero incarnation ID. No raw storage is lent.
 * Tickets are identifiers, not cryptographic capabilities. Caller output pointers
 * must be valid and nonaliasing with the owner. No concurrent or GPU access. */
typedef struct { uint32_t owner, serial; } to_ticket;
typedef struct {
 uint32_t owner, next, ceiling, writer, readers[TO_MAX_READERS];
 unsigned c,h,w,length;
 int8_t data[TO_CAPACITY];
} tensor_owner;
int to_init(tensor_owner*,uint32_t,uint32_t);
int to_offset(unsigned,unsigned,unsigned,unsigned,unsigned,unsigned,unsigned*);
int to_reshape(tensor_owner*,unsigned,unsigned,unsigned);
int to_acquire(tensor_owner*,int,to_ticket*);
int to_release(tensor_owner*,to_ticket);
int to_read(const tensor_owner*,to_ticket,unsigned,unsigned,unsigned,int*);
int to_write(tensor_owner*,to_ticket,unsigned,unsigned,unsigned,int);
#endif
