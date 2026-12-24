(set-logic QF_NIA)
; Mathematical NMS bounds, not a proof of JS parsing or compiler lowering.
(declare-const w Int)
(declare-const h Int)
(assert (and (<= 1 w 2048) (<= 1 h 2048)))
(push) (assert (or (< (* w h) 1) (> (* w h) 4194304))) (check-sat) (pop)
; Intersection is bounded by both box areas; geometry establishes this premise.
(declare-const a Int) (declare-const b Int) (declare-const i Int) (declare-const t Int)
(assert (and (<= 1 a 4194304) (<= 1 b 4194304) (<= 0 i a) (<= i b) (<= 0 t 100)))
(define-fun u () Int (- (+ a b) i))
(push) (assert (or (< u 1) (> u 8388608))) (check-sat) (pop)
(push) (assert (or (< (* i 100) 0) (> (* i 100) 419430400))) (check-sat) (pop)
(push) (assert (or (< (* u t) 0) (> (* u t) 838860800))) (check-sat) (pop)
(push) (assert (= t 100)) (assert (> (* i 100) (* u t))) (check-sat) (pop)
; Strict threshold is important: equal IoU at 100% must not suppress.
(push) (assert (= t 100)) (assert (= a b)) (assert (= i a)) (assert (>= (* i 100) (* u t))) (check-sat) (pop)
