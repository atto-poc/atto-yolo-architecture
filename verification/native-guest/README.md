# Native Atto scalar YOLO guest v1

Independent of the stacked reference PRs. A fixed two-filter 2x2 convolution and lossless packed synthetic head are implemented in Atto, using the brace/colon scalar grammar exercised in atto-source.rs native fixtures. This is not a trained model, full tensor implementation, detector or ownership qualification.

Run `node verification/native-guest/qualify.mjs --oracle-only` to check the independent BigInt dot-product oracle over all 81 ternary inputs. This mode never claims guest execution.

For actual Linux native qualification, build the Rust compiler from an explicitly recorded commit (native/Cargo.toml, binary oresc), then run `node verification/native-guest/qualify.mjs /absolute/path/to/oresc`. Requires Node and cc; no Python. The harness emits real .atto programs, compiles them, checks ELF object magic, links and executes every result under dev and strict AOT. It fails on missing compiler, link failures, timeouts, signals or wrong outputs. Record the compiler and guest commit SHA and exact command/output.

Bounds: filter A is 0..20, filter B is 0..8, and packed head 9*A+B is 0..188; therefore every guest output fits the process exit-code range without truncation. Integer quotient/remainder recover A and B uniquely. The test checks each filter separately as well as the packed result. Mutations are host arithmetic controls, not compiled mutants. Qualification does not include unadmitted pixel values, real image input, NMS, dynamic shapes, heap/actor ownership, GPU or cross-backend parity.

Next: obtain actual native execution, then translate the larger compact graph reference without introducing host-language inference dependencies. The existing stacked PRs retain their own independent evidence and review gates.
