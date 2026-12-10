# Abstract zero-extent VJP bounds

Run `z3 -smt2 verification/pipeline-vjp.smt2` (last five results). Four UNSAT obligations and one SAT mutant were executed locally with Z3. Real-valued relaxation includes every nonnegative integer shape. This establishes outer loop bounds in units of nonempty gradient storage and that one empty adjoint does not imply both are empty. It is not a proof of compiler lowering or actual tensor code execution.
