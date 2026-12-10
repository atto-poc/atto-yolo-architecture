import ctypes as C
z=C.CDLL('libz3.so.4')
z.Z3_mk_config.restype=C.c_void_p
z.Z3_mk_context.argtypes=[C.c_void_p]; z.Z3_mk_context.restype=C.c_void_p
z.Z3_del_config.argtypes=[C.c_void_p]
z.Z3_del_context.argtypes=[C.c_void_p]
z.Z3_eval_smtlib2_string.argtypes=[C.c_void_p,C.c_char_p];z.Z3_eval_smtlib2_string.restype=C.c_char_p

def check(name,decl,assumptions,goal,expected='unsat'):
    cfg=z.Z3_mk_config(); ctx=z.Z3_mk_context(cfg);z.Z3_del_config(cfg)
    script='(set-option :timeout 3000)\n'+decl+'\n'+'\n'.join('(assert '+a+')' for a in assumptions)+'\n(assert '+goal+')\n(check-sat)\n'
    try: result=z.Z3_eval_smtlib2_string(ctx,script.encode()).decode().strip()
    finally:z.Z3_del_context(ctx)
    print(name,result);assert result==expected,(name,result)

def ints(*names):return '\n'.join(f'(declare-const {n} Int)' for n in names)
D=ints('u','n','b')
A=['(<= 0 u)','(<= u b)','(<= 1 b)','(<= b 2147483647)','(> n 0)','(<= n (- b u))']
check('reserve-conservation',D,A,'(or (< (+ u n) 0) (> (+ u n) b) (> (+ u n) 2147483647))')
check('reserve-mutant-no-used-subtraction',D,A[:-1]+['(<= n b)'],'(> (+ u n) b)','sat')
D=ints('u','r','b');A=['(<= 0 u)','(<= u b)','(<= b 2147483647)','(<= 1 r)','(<= r u)']
check('release-conservation',D,A,'(or (< (- u r) 0) (> (- u r) b))')
D=ints('g','old');A=['(<= 0 g)','(< g 2147483647)','(<= 0 old)','(<= old g)']
check('generation-no-wrap-or-old-ticket-match',D,A,'(or (> (+ g 1) 2147483647) (<= (+ g 1) g) (= (+ g 1) old))')
check('generation-mutant-reuse',D,A,'(= g old)','sat')
D=ints('a','b','i','t');A=['(<= 1 a)','(<= a 4194304)','(<= 1 b)','(<= b 4194304)','(<= 0 i)','(<= i a)','(<= i b)','(<= 0 t)','(<= t 100)']
check('iou-union-positive-and-bounded',D,A,'(or (<= (- (+ a b) i) 0) (> (- (+ a b) i) 8388608))')
# Product bounds proven via linear interval monotonicity on a relaxation of actual products.
D='(declare-const x Real)\n(declare-const y Real)';A=['(<= 0 x)','(<= x 8388608)','(<= 0 y)','(<= y 100)']
check('iou-signed-i32-product-bound',D,A,'(or (< (* x y) 0) (> (* x y) 2147483647))')
D='(declare-const c Real)\n(declare-const n Real)';A=['(<= 1 c)','(<= c 256)','(<= 1 n)','(<= n 16384)']
check('raw-output-byte-bound',D,A,'(or (<= (* 4 (+ 4 c) n) 0) (> (* 4 (+ 4 c) n) 17039360))')
# Exact real clipping and rounding in ideal mathematical arithmetic, not IEEE rounding.
D='(declare-const l Real)\n(declare-const r Real)\n(declare-const w Int)';A=['(<= 1 w)','(<= w 2048)','(<= 0 l)','(< l r)','(<= r (to_real w))']
check('clip-outward-rounding-positive-bounded',D,A,'(or (< (to_int l) 0) (> (- (to_int (- r))) w) (>= (to_int l) (- (to_int (- r)))))')
check('round-inward-mutant-empty',D,A,'(>= (- (to_int (- l))) (to_int r))','sat')
# Inverse mapping: prove boundedness and nonempty outward rounding via real relaxation.
D='(declare-const l Real)\n(declare-const r Real)\n(declare-const w Int)'; A=['(<= 1 w)','(<= w 2048)','(<= 0 l)','(< l r)','(<= r (to_real w))']
check('inverse-floor-ceil-positive-bounded',D,A,'(or (< (to_int l) 0) (> (- (to_int (- r))) w) (>= (to_int l) (- (to_int (- r)))))')
# Multiplication monotonicity in ideal real arithmetic; all actual integers are in this domain.
D='(declare-const l Real)\n(declare-const r Real)\n(declare-const e Real)\n(declare-const w Real)'; A=['(<= 1 e)','(<= e 2048)','(<= 1 w)','(<= w 2048)','(<= 0 l)','(< l r)','(<= r e)']
check('inverse-scaled-order-and-bound',D,A,'(or (< (* l w) 0) (>= (* l w) (* r w)) (> (* r w) (* e w)))')
D='(declare-const r Real)\n(declare-const e Real)\n(declare-const w Real)';A=['(<= 1 e)','(<= e 2048)','(<= 1 w)','(<= w 2048)','(<= 0 r)','(<= r e)']
check('inverse-ceil-numerator-i32-bound',D,A,'(or (< (+ (* r w) e -1) 0) (> (+ (* r w) e -1) 4196351))')
D=ints('a','b','o','e');A=['(<= 0 a)','(< a b)','(<= b 2048)','(<= 0 o)','(<= 1 e)','(<= (+ o e) 2048)']
L='(ite (> a o) a o)'; R='(ite (< b (+ o e)) b (+ o e))'
check('inverse-padding-intersection-bounds',D,A+[f'(< {L} {R})'],f'(or (< (- {L} o) 0) (> (- {R} o) e) (>= (- {L} o) (- {R} o)))')
check('inverse-mutant-ignore-padding',D,A+['(<= b o)'],'(> (- b a) 0)','sat')
print('SMT_PASS proofs=11 negative_controls=4')
