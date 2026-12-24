(set-logic QF_LIA)
; Predicate and handoff model. A waiter holds gate until atomic unlock+park;
; changes requiring a wake notify under gate. Core claim is revalidated separately.
(declare-const mode Int)
(declare-const queued Int)
(declare-const active Int)
(declare-const workers Int)
(declare-const parked Bool)
(declare-const signal Bool)
(assert (and (<= 0 mode) (<= mode 2) (<= 0 queued) (<= queued 8) (<= 1 workers) (<= workers 8) (<= 0 active) (<= active workers)))
(define-fun stop () Bool (or (= mode 2) (and (= mode 1) (= queued 0))))
(define-fun claim () Bool (and (not stop) (> queued 0) (< active workers)))
(define-fun wait () Bool (and (not stop) (not claim)))
(push) (assert stop) (assert wait) (check-sat) (pop)
(push) (assert claim) (assert wait) (check-sat) (pop)
(push) (assert claim) (assert (>= active workers)) (check-sat) (pop)
(push) (assert (= mode 1)) (assert (= queued 0)) (assert (not stop)) (check-sat) (pop)
; Handoff: if a waiter parked on a false predicate and a notifier subsequently
; changes it to true, that notifier holds gate and broadcasts.
(declare-const changed Bool)
(assert (=> changed signal))
(push) (assert parked) (assert changed) (assert (not signal)) (check-sat) (pop)
; Mutation control: omitted broadcast on a successful admission (independent mutant).
(push) (assert parked) (assert (= mode 0)) (assert (= queued 1)) (assert (= active 0)) (assert (not signal)) (assert (not changed)) (assert claim) (check-sat) (pop)
