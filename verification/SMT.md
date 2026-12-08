# Optional abstract SMT verification

Run `python3 verification/vision-smt.py` on a Linux verification host with libz3.so.4 installed, without Python packages. Python is verification-only, not an inference runtime dependency. Expect 11 UNSAT obligations (one repeated rounding lemma) and four SAT mutant controls. These are integer/real mathematical models, not a proof of JavaScript floating-point implementation, compiler lowering, native runtime or concurrent actors. Do not run with python -O (assertions are required). No automatic solver install or source export.
