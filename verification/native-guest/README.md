# Native Atto scalar YOLO guest v1

Independent of the stacked reference PRs. A fixed two-filter 2x2 convolution and lossless packed synthetic head are implemented in Atto, using the brace/colon scalar grammar exercised in atto-source.rs native fixtures. This is not a trained model, full tensor implementation, detector or ownership qualification.

Run `node verification/native-guest/qualify.mjs --oracle-only` to check the independent BigInt dot-product oracle over all 81 ternary inputs. This mode never claims guest execution.

For actual Linux native qualification, build the Rust compiler from an explicitly recorded commit (native/Cargo.toml, binary oresc), then run `node verification/native-guest/qualify.mjs /absolute/path/to/oresc`. Requires Node and cc; no Python. The harness emits real .atto programs, compiles them, checks ELF object magic, links and executes every result under dev and strict AOT. It fails on missing compiler, link failures, timeouts, signals or wrong outputs. Record the compiler and guest commit SHA and exact command/output.

Bounds: filter A is 0..20, filter B is 0..8, and packed head 9*A+B is 0..188; therefore every guest output fits the process exit-code range without truncation. Integer quotient/remainder recover A and B uniquely. The test checks each filter separately as well as the packed result. Host arithmetic controls run in oracle-only mode. Native mode additionally compiles three changed expressions in each of two profiles and requires their exact distinct outputs (six compiled controls). Neither mode may count a compile or execution failure as a detected mutant. Qualification does not include unadmitted pixel values, real image input, NMS, dynamic shapes, heap/actor ownership, GPU or cross-backend parity.

Next: obtain actual native execution, then translate the larger compact graph reference without introducing host-language inference dependencies. The existing stacked PRs retain their own independent evidence and review gates.

## Solver and backend admission

`z3 scalar-head.smt2` (from this directory) must return exactly five UNSAT followed by four SAT results. The first five obligations cover both filter ranges, head range, quotient/remainder recovery and output-pair injectivity. SAT controls check non-vacuity and witnesses for three intentionally incorrect expressions. This proves the bounded integer model, not compiler lowering or unrestricted tensor execution.

The identical canonical scalar fixture `contracts/atto-parity-v1/add.atto` (blob 015f8b0f79aafa796a148d2adeff1574e8d6c491) was located in atto-source.rs, .llvm, .java, .wasm, .forge and .net. This establishes a common source spelling, not execution parity for YOLO. Each backend must compile and run the same 243 cases through its own executable adapter, preserving the complete returned value, with explicit backend/compiler/guest commit IDs. Rust uses the provided ELF harness. Other adapters and native results remain pending; absent fixtures in JS/Cranelift at that path are not evidence of absence of compiler support.

## Cranelift Linux AOT adapter

Run `node verification/native-guest/cranelift-qualify.mjs /absolute/path/to/orescranelift` against a pinned compiler. It uses the checked full-width `oreslang_scalar_entry` ABI, four dynamic i64 input parameters, an ELF object and an independent C dot-product oracle. Three ordinary kernels and three compiled mutations each evaluate all 81 inputs, with the host driver linked at -O0/-O2 (972 calls in total). The optimization levels refer to the C driver, not distinct compiler optimization modes. Require exact status/value and output counts. `--harness-self-test` uses independent C control implementations, not Atto output, and rejects wrong value/status controls; it must report guestRuns=0. Record source and compiler commits. Native Cranelift execution is pending; no cross-backend parity admission.

## Closed linked Cranelift profile

The exact prior carrier run 48622403519 passed Rust (486 ordinary + 6 compiled mutations), host checks and Z3, but rejected the parameterized linked entry with E_LINK_MAIN_ARITY. `cranelift-closed.mjs` keeps the same kernels and exhausts 81 input vectors through zero-argument linked main wrappers, matching full i64 status/value through the C ABI. Both C-driver optimization levels run all original and mutated cases (972 total). The dynamic entry rejection is checked explicitly, not counted as a guest pass. This qualifies closed calls only, not dynamic external invocation or general parity.
