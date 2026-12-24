#!/bin/sh
set -eu
cd "$(dirname "$0")/.."
tmp=$(mktemp -d); trap 'rm -rf "$tmp"' EXIT HUP INT TERM
for mutant in stale_claim stale_settle; do
 case "$mutant" in
 stale_claim) sed 's/lock(p);refresh(p);result_slot \*s=find(p,t);/lock(p);result_slot *s=find(p,t);/' reference/native/worker_pool.c > "$tmp/m.c";;
 stale_settle) sed 's/lock(p);refresh(p);s=find(p,t);/lock(p);s=find(p,t);/' reference/native/worker_pool.c > "$tmp/m.c";;
 esac
 clang -std=c11 -O1 -g -Wall -Wextra -Werror -pthread -DWP_TEST_HOOK -Ireference/native reference/native/integrated_graph.c reference/native/result_slot.c "$tmp/m.c" reference/native/sleeping_pool.c verification/monotonic-pool-test.c -o "$tmp/test"
 if timeout 8 "$tmp/test" > "$tmp/log" 2>&1; then echo "$mutant SURVIVED"; exit 1; else rc=$?; case "$rc" in 134) echo "$mutant detected rc=$rc";; *) cat "$tmp/log"; exit "$rc";; esac; fi
done
