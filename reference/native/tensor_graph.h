#ifndef ATTO_TENSOR_GRAPH_H
#define ATTO_TENSOR_GRAPH_H
#include "tensor_concurrent.h"
/* Fixed synthetic graph: input 1x4x4, output 2x4x4. Caller reserves three
 * distinct nonzero incarnation IDs [scratch_id,scratch_id+2] for private
 * scratch objects for the duration of this call. Source snapshot and final
 * publication are individually atomic, not a multi-owner transaction.
 * No scratch ticket escapes. Caller must keep owner objects alive. */
int ct_graph(concurrent_tensor*,to_ticket,concurrent_tensor*,to_ticket,uint32_t scratch_id);
/* Fixed graph specialization; 64 bytes of logical scratch payload.
 * Snapshot and final publication independently atomic; no scratch identities. */
int ct_graph_compact(concurrent_tensor*,to_ticket,concurrent_tensor*,to_ticket);
#endif
