"""Abstract fixture geometry and exact wire bit representation, not native runtime proof."""
from pathlib import Path
import sys
exec(Path(sys.argv[1]).read_text().split("D=ints('u','n','b')")[0])
D=ints('w','h','x'); A=['(<= 1 h 1024)','(= w (* 2 h))','(<= 0 x 1)']
check('fixture-nearest-neighbor-index',D,A,'(or (< (div (* x w) 2) 0) (>= (div (* x w) 2) w) (not (= (div (* x w) 2) (* x h))))')
check('fixture-rgb-triplet-within-frame',D,A,'(or (< (* 3 (div (* x w) 2)) 0) (>= (+ (* 3 (div (* x w) 2)) 2) (* 3 w h)))')
check('fixture-restored-box-exact',D,A,'(or (not (= (div (+ w 1) 2) h)) (<= h 0) (> h w))')
check('incorrect-interleaved-source-stride',D,A+['(= x 1)'],'(not (= (div (* x w) 2) (* 3 (div (* x w) 2))))','sat')
D='(declare-const u (_ BitVec 32))'
lo='((_ extract 7 0) u)'; b1='((_ extract 15 8) u)'; b2='((_ extract 23 16) u)'; hi='((_ extract 31 24) u)'
check('little-endian-four-byte-bit-roundtrip',D,[],f'(not (= u (concat {hi} {b2} {b1} {lo})))')
check('reversed-byte-order-mutant',D,[],f'(not (= u (concat {lo} {b1} {b2} {hi})))','sat')
print('NATIVE_PIPELINE_SMT_PASS proofs=4 counterexamples=2')
