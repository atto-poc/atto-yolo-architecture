#!/usr/bin/env python3
"""Local Linux x86-64 ONNX Runtime 1.21.0 ABI experiment; not a production binding."""
import ctypes as C
import hashlib, json, platform, sys
P=C.c_void_p; S=C.c_size_t; I=C.c_int; Q=C.c_int64; B=C.c_char_p

def fixture():
    def vint(x):
        a=[]
        while x>=128: a.append((x&127)|128); x>>=7
        return bytes(a+[x])
    def v(f,n): return vint(f*8)+vint(n)
    def b(f,x): return vint(f*8+2)+vint(len(x))+x
    def s(f,x): return b(f,x.encode())
    def value(name,dims): return s(1,name)+b(2,b(1,v(1,1)+b(2,b''.join(b(1,v(1,n)) for n in dims))))
    shape=v(1,2)+v(2,7)+v(7,1)+v(7,6)+s(8,'shape')
    node=s(1,'images')+s(1,'shape')+s(2,'detections')+s(4,'Reshape')
    graph=b(1,node)+s(2,'synthetic_reshape')+b(5,shape)+b(11,value('images',[1,3,1,2]))+b(12,value('detections',[1,6]))
    return v(1,8)+s(2,'atto-synthetic-fixture')+b(7,graph)+b(8,v(2,13))

class OrtError(RuntimeError): pass

class Ort:
    # Slots are zero-based in the stable OrtApi layout, independently checked
    # against the v1.21.0 C header and ort-sys public struct declaration.
    def __init__(self):
        if sys.platform!='linux' or platform.machine()!='x86_64' or C.sizeof(P)!=8: raise RuntimeError('unsupported ABI')
        self.lib=C.CDLL('libonnxruntime.so.1.21')
        self.lib.OrtGetApiBase.restype=C.POINTER(P)
        self.lib.OrtGetApiBase.argtypes=[]
        base=self.lib.OrtGetApiBase()
        self.version=C.CFUNCTYPE(B)(base[1])().decode()
        if self.version!='1.21.0': raise RuntimeError('unexpected runtime '+self.version)
        self.api=C.CFUNCTYPE(C.POINTER(P),C.c_uint32)(base[0])(21)
        if not self.api: raise RuntimeError('unsupported API version')
    def fn(self,slot,result,*args): return C.CFUNCTYPE(result,*args)(self.api[slot])
    def call(self,slot,types,*args):
        status=self.fn(slot,P,*types)(*args)
        if status:
            msg=self.fn(2,B,P)(status).decode(errors='replace')
            self.release(93,status)
            raise OrtError(msg)
    def release(self,slot,ptr):
        if ptr: self.fn(slot,None,P)(ptr)

def require(ok,msg):
    if not ok: raise OrtError(msg)

def infer(values):
    o=Ort(); env=P(); opts=P(); session=P(); mem=P(); inp=P(); out=P(); info=P()
    model=fixture(); mb=C.create_string_buffer(model)
    try:
        o.call(3,[I,B,C.POINTER(P)],3,b'atto-worker',C.byref(env))
        o.call(10,[C.POINTER(P)],C.byref(opts))
        for slot in (24,25): o.call(slot,[P,I],opts,1)
        o.call(13,[P,I],opts,0)
        o.call(8,[P,P,S,P,C.POINTER(P)],env,mb,len(model),opts,C.byref(session))
        for slot in (30,31):
            count=S();o.call(slot,[P,C.POINTER(S)],session,C.byref(count));require(count.value==1,'signature count')
        o.call(69,[I,I,C.POINTER(P)],0,0,C.byref(mem))
        data=(C.c_float*6)(*values); shape=(Q*4)(1,3,1,2)
        o.call(49,[P,P,S,C.POINTER(Q),S,I,C.POINTER(P)],mem,data,C.sizeof(data),shape,4,1,C.byref(inp))
        o.call(9,[P,P,C.POINTER(B),C.POINTER(P),S,C.POINTER(B),S,C.POINTER(P)],session,None,(B*1)(b'images'),(P*1)(inp.value),1,(B*1)(b'detections'),1,C.byref(out))
        o.call(65,[P,C.POINTER(P)],out,C.byref(info));typ=I();rank=S();count=S()
        o.call(60,[P,C.POINTER(I)],info,C.byref(typ));o.call(61,[P,C.POINTER(S)],info,C.byref(rank));o.call(64,[P,C.POINTER(S)],info,C.byref(count))
        require((typ.value,rank.value,count.value)==(1,2,6),'output signature')
        dims=(Q*2)();o.call(62,[P,C.POINTER(Q),S],info,dims,2);require(list(dims)==[1,6],'output shape')
        addr=P();o.call(51,[P,C.POINTER(P)],out,C.byref(addr));require(addr.value is not None,'output pointer')
        return list(C.cast(addr,C.POINTER(C.c_float*6)).contents)
    finally:
        for slot,ptr in ((99,info),(96,out),(96,inp),(94,mem),(95,session),(100,opts),(92,env)):o.release(slot,ptr)
