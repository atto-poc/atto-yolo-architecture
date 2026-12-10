"""Abstract transport admission/settlement arithmetic; no OS quiescence proof."""
from pathlib import Path
import sys
exec(Path(sys.argv[1]).read_text().split("D=ints('u','n','b')")[0])
D=ints('a','cap'); A=['(<= 1 cap 64)','(<= 0 a cap)']
check('transport-admit-preserves-capacity',D,A+['(< a cap)'],'(or (< (+ a 1) 0) (> (+ a 1) cap))')
check('transport-settle-preserves-capacity',D,A+['(> a 0)'],'(or (< (- a 1) 0) (> (- a 1) cap))')
check('transport-cancel-retains-active-credit',ints('a','cap','next'),A+['(> a 0)','(= next a)'],'(< next a)')
check('transport-missing-capacity-mutant',D,A,'(> (+ a 1) cap)','sat')
check('transport-double-release-mutant',D,A+['(> a 0)'],'(< (- a 2) 0)','sat')
print('TRANSPORT_SMT_PASS proofs=3 counterexamples=2')
