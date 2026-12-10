# Tiny fixed-weight graph v1

Run `node verification/tiny-graph.mjs`. Synthetic 4x4 binary image -> stride-2 2x2 convolution -> coarse global sum -> local/coarse fusion -> thresholded, nonoverlapping detections. Not a trained model, full YOLO implementation, or native compiler qualification.

Integer convolution bounds: dimensions 1..64, kernel 1..7, stride 1..4, padding 0..3, pixels 0..255, weights -127..127, bias +/-1,000,000. Each product magnitude <=32,385; at most 49 terms, so every partial sum magnitude <=2,586,865 < 2^31. Output sides <=70, output length <=4,900; checked input indices are within h*w. The finite graph's local counts are 0..4, coarse 0..16, fused scores 0..80. Half-open 2x2 boxes are disjoint and inside 4x4; each cell contributes at most one box. Exhaustive image domain plus independent scatter/gather convolution differential. Host-only.

## Solver and guest

`z3 verification/tiny-bounds.smt2` must emit unsat, unsat, unsat, sat. The last query deliberately violates the pixel bound and supplies a counterexample. The SMT obligations prove product, partial-sum (given term-count and subtotal bounds), and fused-score bounds, not actual compiler lowering. Standalone `tests/conformance/tiny-graph.atto` must return 0 on all nine pinned backends; no native receipt yet. The scalar guest is not a complete convolution or tensor execution.

Canonicalized the candidate to braced typed immutable scalar syntax. `verification/native-guest/graph-fixtures.mjs` executes the exact fixture and compiled distinguishing mutations; a compiler rejection is not a pass. Full nine-backend parity remains pending.
