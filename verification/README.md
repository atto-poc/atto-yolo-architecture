# Verification admission

Run `node verification/bounded-model.mjs` for an independent host model of bounded image sizes, offsets, worker admission/dispatch/completion/cancellation and integer NMS pair decisions. This is not Atto execution or a proof of actor concurrency.

Arithmetic argument: admitted width/height are 1..2048, RGB channels exactly 3, batch exactly 1. Maximum float32 tensor bytes = 50,331,648; maximum element offset = 12,582,911. For valid coordinates, each Horner index is nonnegative and the final offset is strictly below 3*h*w. Both box areas are at most 4,194,304, so 100*union <= 838,860,800 and 100*intersection <= 419,430,400, within signed i32. Valid nonempty boxes have positive union, so cross multiplication preserves strict IoU comparison.

Inductive capacity argument: start q=f=0, 1<=workers<=capacity<=64. Admit only if q+f<capacity; dispatch only if q>0 and f<workers (preserves total); completion only if f>0; queued cancellation only if q>0. Rejection leaves state unchanged. Each transition preserves 0<=q, 0<=f<=workers and q+f<=capacity. The host explorer enumerates all reachable states for capacities 1..8; it does not establish atomicity, stale-ticket fencing, ownership or actual runtime behavior.

Required next: guest compilation/execution, ownership transfers, ticket-generation isolation, GPU fence lifetime, full NMS ordering, actual ONNX/native model inference, cross-backend differential evidence. No unsupported capability is claimed.
