# Pipeline qualification

Optional local native test: `node verification/native-pipeline.test.mjs` on the documented exact experimental Linux runtime. It executes the synthetic fixture and requires a zero-diagnostic worker receipt. It is not a production approval. Abstract SMT: `z3 -smt2 verification/pipeline-vjp.smt2` (first 13 results). Locally rerun: 35 source-box comparisons, 37 native receipts, 259 wire round-trips, 12 integration controls; nine UNSAT and four SAT controls. Neither trained-model inference nor compiled Atto actors are qualified.
