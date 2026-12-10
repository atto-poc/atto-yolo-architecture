"""Abstract zero-extent work bounds, not proof of a compiled guest."""
from pathlib import Path
import sys
# Reuse helper from an explicit previously reviewed suite.
exec(Path(sys.argv[1]).read_text().split("D=ints('u','n','b')")[0])
D='(declare-const m Real)\n(declare-const k Real)\n(declare-const n Real)\n(declare-const a Real)\n(declare-const b Real)'
A=['(or (= m 0) (>= m 1))','(or (= k 0) (>= k 1))','(or (= n 0) (>= n 1))','(= a (* m k))','(= b (* k n))']
check('nonempty-left-outer-bounded',D,A+['(> a 0)'],'(> m a)')
check('nonempty-right-outer-bounded',D,A+['(> b 0)'],'(> k b)')
check('left-empty-right-live-implies-no-left-rows',D,A+['(= a 0)','(> b 0)'],'(not (= m 0))')
check('right-empty-left-live-implies-zero-columns',D,A+['(= b 0)','(> a 0)'],'(not (= n 0))')
check('or-guard-mutant-skips-live-adjoint',D,A+['(or (= a 0) (= b 0))'],'(or (> a 0) (> b 0))','sat')
print('VJP_ABSTRACT_SMT_PASS proofs=4 counterexamples=1')
