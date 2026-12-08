(set-logic QF_LIA)
; Mathematical span arithmetic and abstract lock/authorization obligations.
(declare-const length Int)
(declare-const off Int)
(declare-const n Int)
(declare-const i Int)
(assert (and (<= 0 length 65536) (<= 0 off 4294967295) (<= 0 n 4294967295)))
(define-fun span () Bool (and (<= off length) (<= n (- length off))))
(push) (assert span) (assert (and (<= 0 i) (< i n))) (assert (or (< (+ off i) 0) (>= (+ off i) length))) (check-sat) (pop)
(push) (assert span) (assert (> (+ off n) 65536)) (check-sat) (pop)
(push) (assert span) (assert (= off length)) (assert (> n 0)) (check-sat) (pop)
(declare-const d Int) (declare-const s Int) (declare-const j Int)
; Forward move when dst <= src: a prior write cannot destroy a future source.
(push) (assert (<= d s)) (assert (and (<= 0 j) (< j i) (< i n))) (assert (= (+ d j) (+ s i))) (check-sat) (pop)
; Reverse move when dst > src: a prior write cannot destroy a future source.
(push) (assert (> d s)) (assert (and (<= 0 i) (< i j) (< j n))) (assert (= (+ d j) (+ s i))) (check-sat) (pop)
; Strict lock order cannot have a three-edge cycle (extends by transitivity).
(declare-const a Int) (declare-const b Int) (declare-const c Int)
(push) (assert (and (< a b) (< b c) (< c a))) (check-sat) (pop)
(declare-const writeAuth Bool) (declare-const readAuth Bool) (declare-const srcSpan Bool)
(define-fun copyOK () Bool (and writeAuth readAuth span srcSpan))
(push) (assert copyOK) (assert (or (not writeAuth) (not readAuth) (not srcSpan))) (check-sat) (pop)
; Mutant: forward overlapping move can overwrite a future source.
(push) (assert (> d s)) (assert (and (<= 0 j) (< j i) (< i n))) (assert (= (+ d j) (+ s i))) (check-sat) (pop)
; Mutant: using read authorization to permit destination mutation.
(push) (assert (not writeAuth)) (assert readAuth) (assert span) (assert srcSpan) (assert (not copyOK)) (check-sat) (pop)
