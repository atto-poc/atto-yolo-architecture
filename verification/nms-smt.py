"""Abstract NMS geometry and ordering obligations, not whole implementation proof."""
from pathlib import Path
import sys
exec(Path(sys.argv[1]).read_text().split("D=ints('u','n','b')")[0])
D=ints('a','b','c','d')
A=['(<= 0 a)','(< a b)','(<= b 2048)','(<= 0 c)','(< c d)','(<= d 2048)']
L='(ite (> a c) a c)'; R='(ite (< b d) b d)'; O=f'(ite (> {R} {L}) (- {R} {L}) 0)'
check('overlap-axis-bounds',D,A,f'(or (< {O} 0) (> {O} (- b a)) (> {O} (- d c)))')
check('unclamped-overlap-mutant',D,A,f'(< (- {R} {L}) 0)','sat')
D='(declare-const x Real)\n(declare-const y Real)\n(declare-const w Real)\n(declare-const h Real)'
A=['(<= 0 x w 2048)','(<= 0 y h 2048)']
check('intersection-area-contained',D,A,'(or (< (* x y) 0) (> (* x y) (* w h)) (> (* x y) 4194304))')
D=ints('s','t','i','j'); A=['(<= 0 s 1000000)','(<= 0 t 1000000)','(<= 0 i 1023)','(<= 0 j 1023)','(not (= i j))']
K='(or (> s t) (and (= s t) (< i j)))'; R='(or (> t s) (and (= s t) (< j i)))'
check('score-index-total-order',D,A,f'(or (and {K} {R}) (and (not {K}) (not {R})))')
check('score-only-mutant-tie',D,A,'(= s t)','sat')
D='(declare-const i Real)\n(declare-const u Real)\n(declare-const t Real)\n(declare-const v Real)';A=['(<= 0 i u)','(> u 0)','(<= 0 t v 100)','(> (* i 100) (* u v))']
check('suppression-threshold-monotone',D,A,'(<= (* i 100) (* u t))')
print('NMS_SMT_PASS proofs=4 counterexamples=2')
