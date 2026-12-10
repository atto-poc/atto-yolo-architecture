"""Fixed synthetic profile, not general model admission. Exact 40-byte little-endian messages."""
import struct,math
FRAME=struct.Struct('<4sIII6f')
MAX_GENERATION=2147483647

def decode(data,magic):
    if type(data) is not bytes or len(data)!=FRAME.size: raise ValueError('length')
    tag,g,n,reserved,*v=FRAME.unpack(data)
    if tag!=magic or not 1<=g<=MAX_GENERATION or n!=6 or reserved!=0: raise ValueError('header')
    if not all(math.isfinite(x) and 0<=x<=1 for x in v): raise ValueError('domain')
    return g,v

def encode(magic,g,v):
    data=FRAME.pack(magic,g,6,0,*v)
    decode(data,magic)
    return data
