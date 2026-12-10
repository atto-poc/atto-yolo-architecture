from pathlib import Path
import sys
exec(Path(sys.argv[1]).read_text().split("D=ints('u','n','b')")[0])
D=ints('r','i','f');A=['(<= 0 r 1024)','(<= 0 i)','(< i r)','(<= 0 f 5)']
check('decoded-field-within-exact-row-storage',D,A,'(or (< (+ (* 6 i) f) 0) (>= (+ (* 6 i) f) (* 6 r)))')
check('decoded-inclusive-row-mutant',D,A[:2]+['(<= i r)',A[3]],'(>= (+ (* 6 i) f) (* 6 r))','sat')
D='(declare-const k Real)\n(declare-const c Real)\n(declare-const n Real)\n(declare-const i Real)';A=['(<= 5 k 260)','(<= 1 n 16384)','(<= 0 c)','(<= c (- k 1))','(<= 0 i)','(<= i (- n 1))']
check('raw-channel-field-within-exact-storage',D,A,'(or (< (+ (* c n) i) 0) (> (+ (* c n) i) (- (* k n) 1)))')
D=ints('n','b','c','i','j');A=['(<= 1 n 16384)','(<= 0 b)','(>= c (+ b n))','(<= 0 i)','(< i n)','(<= 0 j)','(< j n)']
check('nonoverlapping-channel-offsets',D,A,'(>= (+ b i) (+ c j))')
check('channel-stride-minus-one-mutant',D,A[:2]+['(= c (+ b n -1))']+A[3:],'(= (+ b i) (+ c j))','sat')
D=ints('n','i','j');A=['(<= 0 n 1024)','(<= 0 i)','(< i j n)']
check('decoded-six-field-rows-disjoint',D,A,'(>= (+ (* 6 i) 5) (* 6 j))')
print('OUTPUT_SMT_PASS proofs=4 counterexamples=2')
