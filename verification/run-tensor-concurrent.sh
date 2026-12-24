#!/bin/sh
set -eu
cd "$(dirname "$0")/.."
tmp=$(mktemp -d); trap 'rm -rf "$tmp"' EXIT HUP INT TERM
cc=${CC:-clang}; flags=${SANITIZERS:-address,undefined}
"$cc" -std=c11 -O1 -g -Wall -Wextra -Werror -pthread -fsanitize="$flags" -fno-sanitize-recover=all -Ireference/native reference/native/tensor_owner.c reference/native/tensor_concurrent.c verification/tensor-concurrent-test.c -o "$tmp/test"
timeout 30 "$tmp/test"
