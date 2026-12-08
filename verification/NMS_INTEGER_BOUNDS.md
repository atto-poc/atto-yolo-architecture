# Integer NMS bound checks

Z3 4.13.3.0: five UNSAT and one expected SAT. Each box area <= 4,194,304; union <= 8,388,608; threshold products <= 838,860,800, inside signed i32. The intersection bounds are premises from half-open rectangle geometry. Strict 100% threshold cannot suppress; inclusive mutant has a counterexample. These are mathematical bounds, not compiler refinement. 
