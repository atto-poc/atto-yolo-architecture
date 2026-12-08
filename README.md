# Atto YOLO architecture

Python-free independent YOLO-style inference orchestration PoC. Atto application primitives; independent JavaScript host verification only. No pretrained weights, graph execution, real camera or live detection included.

Pipeline target: capture -> bounded admission -> RGB preprocessing -> CPU/GPU/ONNX worker pool -> deterministic class-aware NMS -> detection events. Reserve capacity before allocation; transfer exclusive frame ownership, release exactly once on completion/cancel; no implicit backend fallback.

Bounded profile v1: batch 1, RGB, max 2048x2048, max 64 admitted frames (configure a separate total byte budget before allocation). Scalar checked sizing, offsets, admission predicates and exact integer-pixel pair suppression are implemented as draft Atto source, not compiler-qualified. Full NMS, actor execution, model adapters and profiling remain pending.

Run independent model: `node verification/bounded-model.mjs`. See [verification](verification/README.md) for arithmetic and transition invariants, [conformance](tests/conformance/README.md) for nine-backend qualification, and [benchmarks](benchmarks/README.md) for metrics. Host-model success is not native inference or compiler parity.
