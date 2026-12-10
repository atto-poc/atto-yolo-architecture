# Bounded RGB layout verification

Run `z3 -smt2 verification/rgb-layout.smt2` with Z3 installed. The expected status lines, in order, are UNSAT, UNSAT, UNSAT, SAT (solver prints lowercase). Reject unknown, missing or extra statuses, errors and nonzero exit. No Python is necessary.

The first three queries negate index bounds, byte-size bounds, and complete float32 access bounds. The final query demonstrates a counterexample to a mutant that omits the channel stride. The model uses a real relaxation of the admitted integer domain; it does not establish source/lowering correspondence or finite-width intermediate evaluation beyond these bounds.

Local execution on 2026-12-09 via libz3.so.4 returned unsat, unsat, unsat, sat. This is abstract model evidence only, not an Atto guest receipt or a green GitHub check.

Native admission must still compile and execute src/tensor/layout.atto and src/tensor/tensor.atto on each supported backend; require actual maximum-index, invalid-coordinate and invalid-shape tests, plus matching diagnostic/return semantics. Mini is an actor-free profile; qualify scalar geometry separately.

The current branch contains legacy Python SMT wrappers and fixture-worker scripts, contrary to the Python-free project requirement. Do not execute or ship these as part of the admitted implementation. Migrate solver wrappers to SMT-LIB and replace fixture transport with Atto before removing the legacy files; preserve their unique test obligations. The source-policy check must remain fail-closed. Host model passes cannot substitute for guest execution.
