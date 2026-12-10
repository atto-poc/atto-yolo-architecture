# LLVM and core Wasm32 qualification candidate

Run `node verification/native-guest/llvm-wasm-qualify.mjs llvm /absolute/path/to/oreslang-llvmc` or use `wasm32` mode, with clang and wasm-ld installed. Same Atto kernel file, 81 input vectors per kernel, three arithmetic mutants and independent BigInt dot-product oracle: 243 ordinary and 243 mutated cases per mode.

LLVM uses the compiler's documented `--target=host` interface, renames only the generated i32 process-main wrapper and links a C observer calling the full-width i64 guest symbol. Wasm uses `--target=wasm32`, clang and wasm-ld, validates the module, rejects every import, and executes the exported main. The exported main is i64 and must return a JavaScript BigInt exactly matching the oracle; this is core Wasm32 execution, not Wasmtime native AOT or a separate independent frontend. No host fallback. Record exact source, compiler and workflow receipts. Native results pending.

The checked i64 multiplication lowering may require compiler-rt `__multi3`; provide `WASM_BUILTINS` pointing to the matching toolchain's static Wasm32 builtins archive. No undefined-symbol allowance, host import, or hand-written arithmetic fallback. Prior native LLVM job passed all 486 cases; the Wasm linker rejection is not a guest pass.
