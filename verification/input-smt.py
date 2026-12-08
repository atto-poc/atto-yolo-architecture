from pathlib import Path
import sys
exec(Path(sys.argv[1]).read_text().split("D=ints('u','n','b')")[0])
D=ints('n','i','base','storage')
A=['(<= 1 n 12582912)','(<= 0 i)','(< i n)','(<= 0 base)','(<= (+ base (* 4 n)) storage)','(<= storage 2147483647)']
check('float-element-span-in-bounds',D,A,'(or (< (+ base (* 4 i)) base) (> (+ base (* 4 i) 4) storage))')
check('unscaled-offset-mutant',D,A,'(and (> i 0) (not (= (+ base i) (+ base (* 4 i)))))','sat')
D=ints('n','i','j');A=['(<= 1 n 12582912)','(<= 0 i)','(< i j n)']
check('distinct-float-elements-disjoint',D,A,'(> (+ (* 4 i) 4) (* 4 j))')
D=ints('rgb','tensor','budget');A=['(<= 1 rgb 12582912)','(<= 1 tensor 50331648)','(<= rgb budget 2147483647)','(<= tensor (- budget rgb))']
check('combined-input-output-byte-budget',D,A,'(or (> (+ rgb tensor) budget) (> (+ rgb tensor) 2147483647))')
check('missing-input-budget-mutant',D,A[:-1]+['(<= tensor budget)'],'(> (+ rgb tensor) budget)','sat')
print('INPUT_SMT_PASS proofs=3 counterexamples=2')
