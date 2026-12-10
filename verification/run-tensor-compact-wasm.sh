#!/bin/sh
set -eu
cd "$(dirname "$0")/.."
tmp=$(mktemp -d); trap 'rm -rf "$tmp"' EXIT HUP INT TERM
clang --target=wasm32 -std=c11 -O2 -Wall -Wextra -Werror -nostdlib -ffreestanding -fno-builtin -DWASM_TEST -Ireference/native reference/native/tensor_owner.c reference/native/tensor_concurrent.c reference/native/tensor_graph.c verification/compact_test.c verification/graph_wasm_memory.c -Wl,--no-entry -Wl,-z,stack-size=524288 -Wl,--export=run_tests -Wl,--export=count_cases -Wl,--export=count_cells -Wl,--export=count_rejected -Wl,--export=count_unchanged -Wl,--export=count_parity -Wl,--export=count_preserved -o "$tmp/graph.wasm"
node --input-type=module - "$tmp/graph.wasm" <<'JS'
import fs from 'node:fs';const mod=await WebAssembly.compile(fs.readFileSync(process.argv[2]));if(WebAssembly.Module.imports(mod).length)throw Error('unexpected imports');const {exports:e}=await WebAssembly.instantiate(mod);if(e.run_tests()!==0)throw Error('failed');console.log(JSON.stringify({imports:0,graph_cases:e.count_cases(),oracle_cells:e.count_cells(),input_preservation_checks:e.count_preserved(),composed_parity:e.count_parity(),rejection_controls:e.count_rejected(),unchanged_cells:e.count_unchanged(),result:'PASS'}));
JS
