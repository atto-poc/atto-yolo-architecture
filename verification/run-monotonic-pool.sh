#!/bin/sh
set -eu
cd "$(dirname "$0")/.."
tmp=$(mktemp -d); trap 'rm -rf "$tmp"' EXIT HUP INT TERM
cc=${CC:-clang}; flags=${SANITIZERS:-address,undefined}
"$cc" -std=c11 -O1 -g -Wall -Wextra -Werror -pthread -fsanitize="$flags" -DWP_TEST_HOOK -Ireference/native reference/native/integrated_graph.c reference/native/result_slot.c reference/native/worker_pool.c reference/native/sleeping_pool.c verification/monotonic-pool-test.c -o "$tmp/test"
timeout 30 "$tmp/test"
