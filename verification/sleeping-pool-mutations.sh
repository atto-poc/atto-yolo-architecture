#!/bin/sh
set -eu
cd "$(dirname "$0")/.."
tmp=$(mktemp -d); trap 'rm -rf "$tmp"' EXIT HUP INT TERM
for mutant in no_wrapper_notify no_settle_notify no_abort_exit; do
 case "$mutant" in
 no_wrapper_notify) sed 's/if(r||p->monotonic)notify(p);/if(0)notify(p);/' reference/native/sleeping_pool.c > "$tmp/m.c";;
 no_settle_notify) sed 's/lock(p);notify(p);unlock(p);/lock(p);unlock(p);/' reference/native/sleeping_pool.c > "$tmp/m.c";;
 no_abort_exit) sed 's/c.mode==WP_ABORT||/0||/' reference/native/sleeping_pool.c > "$tmp/m.c";;
 esac
 clang -std=c11 -O1 -g -Wall -Wextra -Werror -pthread -DWP_TEST_HOOK -Ireference/native reference/native/integrated_graph.c reference/native/result_slot.c reference/native/worker_pool.c "$tmp/m.c" verification/sleeping-pool-test.c -o "$tmp/test"
 if timeout 3 "$tmp/test" > "$tmp/log" 2>&1; then echo "$mutant SURVIVED"; exit 1; else rc=$?; case "$rc" in 124|134) echo "$mutant detected rc=$rc";; *) cat "$tmp/log"; exit "$rc";; esac; fi
done
