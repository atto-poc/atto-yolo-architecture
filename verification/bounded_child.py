#!/usr/bin/env python3
"""POSIX trusted-worker process limit experiment, not a security sandbox."""
import os, resource, signal, subprocess, tempfile, time, math

def run_bounded(argv, *, wall=5, memory=512*1024*1024, cpu=3, output=256*1024, request=b''):
    if type(request) is not bytes or len(request)>1048576: raise ValueError('request cap')
    if not argv or not all(isinstance(x,str) for x in argv): raise ValueError('argv')
    if not (type(wall) in (int,float) and math.isfinite(wall) and 0<wall<=30 and all(type(x) is int for x in (memory,cpu,output)) and 32*1024*1024<=memory<=2*1024**3 and 1<=cpu<=30 and 1024<=output<=1024*1024): raise ValueError('limits')
    def limit():
        resource.setrlimit(resource.RLIMIT_AS,(memory,memory))
        resource.setrlimit(resource.RLIMIT_CPU,(cpu,cpu+1))
        resource.setrlimit(resource.RLIMIT_FSIZE,(output,output))
        resource.setrlimit(resource.RLIMIT_CORE,(0,0))
        resource.setrlimit(resource.RLIMIT_NOFILE,(64,64))
    with tempfile.TemporaryDirectory(prefix='atto-native-') as tmp:
        with open(tmp+'/out','w+b') as out, open(tmp+'/err','w+b') as err, open(tmp+'/in','w+b') as inp:
            inp.write(request); inp.seek(0)
            started=time.monotonic()
            p=subprocess.Popen(argv,stdin=inp,stdout=out,stderr=err,start_new_session=True,preexec_fn=limit,close_fds=True,cwd=tmp,env={'PATH':'/usr/bin:/bin','LANG':'C.UTF-8'})
            timed=False
            try:
                # Observe exit without reaping the session leader. Its PID remains
                # reserved until the group retirement signal has been issued.
                while True:
                    if os.waitid(os.P_PID,p.pid,os.WEXITED|os.WNOHANG|os.WNOWAIT): break
                    remaining=started+wall-time.monotonic()
                    if remaining<=0: timed=True; break
                    time.sleep(min(.01,remaining))
            finally:
                try: os.killpg(p.pid,signal.SIGKILL)
                except ProcessLookupError: pass
                p.wait()
            out.seek(0);err.seek(0);stdout=out.read(output+1);stderr=err.read(output+1)
            if len(stdout)>output or len(stderr)>output: raise RuntimeError('output invariant')
            return {'returncode':p.returncode,'timeout':timed,'stdout':stdout,'stderr':stderr,'elapsed':time.monotonic()-started}
