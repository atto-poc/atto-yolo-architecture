"""Abstract logical payload accounting and clipping properties, not native memory safety."""
from pathlib import Path
import sys
exec(Path(sys.argv[1]).read_text().split("D=ints('u','n','b')")[0])
D=ints('rgb','tensor','output','budget')
A=['(<= 3 rgb 12582912)','(<= 12 tensor 50331648)','(<= 24 output 17039360)','(<= 1 budget 2147483647)','(<= (+ rgb (* 2 tensor) output) budget)']
check('payload-admission-conservation',D,A,'(or (> (+ rgb tensor) budget) (> (+ rgb (* 2 tensor)) budget) (> (+ rgb (* 2 tensor) output) budget))')
check('maximum-payload-fits-i32',D,A[:-1],'(> (+ rgb (* 2 tensor) output) 2147483647)')
check('single-copy-budget-mutant',D,A[:-1]+['(<= (+ rgb tensor output) budget)'],'(> (+ rgb (* 2 tensor) output) budget)','sat')
D=ints('a','b','o','e')
A=['(<= 0 a)','(< a b)','(<= b 2048)','(<= 0 o)','(<= 1 e)','(<= (+ o e) 2048)']
L='(ite (> a o) a o)';R='(ite (< b (+ o e)) b (+ o e))'
check('content-clipped-interval-contained',D,A+[f'(< {L} {R})'],f'(or (< {L} a) (< {L} o) (> {R} b) (> {R} (+ o e)))')
check('padding-only-interval-cannot-be-admitted',D,A+['(or (<= b o) (>= a (+ o e)))'],f'(< {L} {R})')
check('unfiltered-padding-mutant',D,A+['(<= b o)'],'(< a b)','sat')
# An admitted clipped model interval stays unchanged under a second clip.
check('content-clip-idempotent',D,A+[f'(< {L} {R})'],f'(or (not (= (ite (> {L} o) {L} o) {L})) (not (= (ite (< {R} (+ o e)) {R} (+ o e)) {R})))')
print('PIPELINE_SMT_PASS proofs=5 counterexamples=2')
