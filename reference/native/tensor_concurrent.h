#ifndef ATTO_TENSOR_CONCURRENT_H
#define ATTO_TENSOR_CONCURRENT_H
#include <stdatomic.h>
#include "tensor_owner.h"
/* All access must go through this adapter. Init before publication; no copying,
 * reinitialization or destruction until all calls have joined. Caller guarantees
 * unique owner incarnation, valid nonaliasing arguments and trusted tickets.
 * Serialized linearization, not lock-free or fair. */
typedef struct { atomic_uint gate; tensor_owner core; unsigned closed; } concurrent_tensor;
int ct_init(concurrent_tensor*,uint32_t,uint32_t);
int ct_reshape(concurrent_tensor*,unsigned,unsigned,unsigned);
int ct_acquire(concurrent_tensor*,int,to_ticket*);
int ct_release(concurrent_tensor*,to_ticket);
int ct_read(concurrent_tensor*,to_ticket,unsigned,unsigned,unsigned,int*);
int ct_write(concurrent_tensor*,to_ticket,unsigned,unsigned,unsigned,int);
/* Close seals admission and reshape; live leases remain usable until release. */
int ct_close(concurrent_tensor*);
/* Informational only: does not authorize object destruction. */
int ct_drained(concurrent_tensor*);
/* Flat NCHW spans. Zero-length operations still require live leases and
 * offsets <= visible length. Existing leases remain usable after close.
 * Cross-owner copy requires distinct objects and distinct immutable owner IDs.
 * Every bulk operation validates all arguments before modifying any cell. */
int ct_fill(concurrent_tensor*,to_ticket,unsigned,unsigned,int);
int ct_move(concurrent_tensor*,to_ticket,unsigned,unsigned,unsigned);
int ct_copy(concurrent_tensor*,to_ticket,unsigned,concurrent_tensor*,to_ticket,unsigned,unsigned);
/* Depthwise 3x3 correlation, stride 1, zero padding, signed int8 saturation.
 * Same shape, distinct owners; kernel passed by value, bias in +/-1000000.
 * Source is read-authorized, destination write-authorized. No in-place use. */
typedef struct { int8_t weight[9]; } ct_kernel3;
int ct_conv3(concurrent_tensor*,to_ticket,concurrent_tensor*,to_ticket,ct_kernel3,int);
/* Pointwise channel mixing, OI weights, per-output bias, int8 saturation.
 * Same spatial shape, distinct owners, up to 16 input/output channels.
 * Parameters passed by value; inactive weights/biases ignored. */
typedef struct { int8_t weight[16][16]; int32_t bias[16]; } ct_pointwise;
int ct_conv1(concurrent_tensor*,to_ticket,concurrent_tensor*,to_ticket,ct_pointwise);
/* Distinct owners, same channel count. Pool drops odd edges; upsample
 * duplicates nearest cells. Shapes must match exactly before any writes. */
int ct_pool2(concurrent_tensor*,to_ticket,concurrent_tensor*,to_ticket);
int ct_up2(concurrent_tensor*,to_ticket,concurrent_tensor*,to_ticket);
/* Concatenate channel planes in left/right order. Three distinct owners,
 * exact spatial shape and destination channel sum. All checks precede writes. */
int ct_concat(concurrent_tensor*,to_ticket,concurrent_tensor*,to_ticket,concurrent_tensor*,to_ticket);
/* Requantize visible int8 cells: round ties away from zero, add zero point,
 * saturate to int8. Distinct owners with identical shapes. */
int ct_requant(concurrent_tensor*,to_ticket,concurrent_tensor*,to_ticket,uint32_t,unsigned,int);
#endif
