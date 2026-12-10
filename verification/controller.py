"""One trusted worker per request, bounded process and output; no cgroup guarantee."""
import sys,pathlib,json,hashlib
from worker_wire import FRAME,decode
from bounded_child import run_bounded
ROOT=pathlib.Path(__file__).resolve().parent

def main():
    request=sys.stdin.buffer.read(FRAME.size+1)
    g,_=decode(request,b'AVQ1')
    result=run_bounded([sys.executable,'-I','-c','import sys;sys.path.insert(0,sys.argv[1]);from worker import main;main()',str(ROOT)],request=request,wall=10,output=1048576)
    e=result['stderr']; diagnostics=e.count(b'Schema error:')
    sys.stderr.write(json.dumps({'returncode':result['returncode'],'timeout':result['timeout'],'stderr_bytes':len(e),'duplicate_schema_lines':diagnostics,'stderr_sha256':hashlib.sha256(e).hexdigest()})+'\n')
    if result['returncode']!=0 or result['timeout']:raise RuntimeError('worker failed')
    # Experimental opt-in permits the known diagnostics, never implicit production admission.
    if e and (sys.argv[1:]!=['--allow-known-diagnostics'] or hashlib.sha256(e).hexdigest()!='216a59fcc0b40bb2f2779f556548922605048b0ca77b316709ee3999e71079aa' or diagnostics!=567):
        raise RuntimeError('worker diagnostics')
    got,_=decode(result['stdout'],b'AVR1')
    if got!=g:raise RuntimeError('stale reply')
    sys.stdout.buffer.write(result['stdout'])
if __name__=='__main__':
    try:main()
    except Exception:
        sys.stderr.write('CONTROLLER_REJECTED\n');sys.exit(1)
