import sys,hashlib
from worker_wire import decode,encode,FRAME
from ort_fixture import infer,fixture

def main():
    g,v=decode(sys.stdin.buffer.read(FRAME.size+1),b'AVQ1')
    if hashlib.sha256(fixture()).hexdigest()!= 'c38b1af101681cd780b06debeac95aaa8db8ae86c00cab6fa489d7d7001ff0d9': raise ValueError('fixture identity')
    result=infer(v)
    sys.stdout.buffer.write(encode(b'AVR1',g,result))
if __name__=='__main__':
    try:main()
    except Exception:
        sys.stderr.write('WORKER_REJECTED\n');sys.exit(1)
