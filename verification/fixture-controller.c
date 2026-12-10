/* Linux trusted fixed-fixture supervisor; not a security sandbox. */
#define _GNU_SOURCE
#include <errno.h>
#include <fcntl.h>
#include <signal.h>
#include <stdint.h>
#include <stdio.h>
#include <stdlib.h>
#include <string.h>
#include <sys/resource.h>
#include <sys/stat.h>
#include <sys/types.h>
#include <sys/wait.h>
#include <time.h>
#include <unistd.h>
#include "fixture-wire.c"

static int limit(int resource,rlim_t soft,rlim_t hard) {
    const struct rlimit lim={soft,hard};
    return setrlimit(resource,&lim)==0;
}
static int64_t now_ms(void) {
    struct timespec ts;
    if(clock_gettime(CLOCK_MONOTONIC,&ts)!=0)return -1;
    return (int64_t)ts.tv_sec*1000+ts.tv_nsec/1000000;
}
static int bounded(const char *worker,unsigned wall,const unsigned char request[40],unsigned char reply[40]) {
    FILE *in=NULL,*out=NULL,*err=NULL; pid_t child=-1;
    char cwd[]="/tmp/atto-fixture-XXXXXX"; int created=0,pass=0;
    struct fixture_frame req,rep;
    if(!fixture_decode(request,40,0,0,&req))return 0;
    if(!mkdtemp(cwd))goto done;
    created=1;
    in=tmpfile();out=tmpfile();err=tmpfile();
    if(!in||!out||!err||fwrite(request,1,40,in)!=40||fflush(in)||fseek(in,0,SEEK_SET))goto done;
    int64_t start=now_ms();if(start<0)goto done;
    child=fork();
    if(child<0)goto done;
    if(child==0) {
        if(setsid()<0||chdir(cwd)!=0||
           dup2(fileno(in),STDIN_FILENO)<0||dup2(fileno(out),STDOUT_FILENO)<0||dup2(fileno(err),STDERR_FILENO)<0||
           close_range(3,~0U,0)!=0||
           !limit(RLIMIT_AS,512*1024*1024,512*1024*1024)||
           !limit(RLIMIT_CPU,3,4)||!limit(RLIMIT_FSIZE,1024*1024,1024*1024)||
           !limit(RLIMIT_CORE,0,0)||!limit(RLIMIT_NOFILE,64,64))_exit(125);
        char *const argv[]={(char*)worker,NULL};
        char *const env[]={"PATH=/usr/bin:/bin","LANG=C.UTF-8",NULL};
        execve(worker,argv,env);_exit(126);
    }
    int observed=0,retired=1;
    for(;;) {
        siginfo_t info={0};
        if(waitid(P_PID,(id_t)child,&info,WEXITED|WNOHANG|WNOWAIT)!=0) {
            if(errno==EINTR)continue;
            break;
        }
        if(info.si_pid==child){observed=1;break;}
        int64_t now=now_ms();if(now<0||now-start>=wall)break;
        struct timespec nap={0,10000000};(void)nanosleep(&nap,NULL);
    }
    /* Keep the leader unreaped until its session's process group is retired.
       Also signal the PID: the child may not have completed setsid yet. */
    if(kill(-child,SIGKILL)!=0&&errno!=ESRCH)retired=0;
    if(kill(child,SIGKILL)!=0&&errno!=ESRCH)retired=0;
    int status=0;pid_t waited;
    do{waited=waitpid(child,&status,0);}while(waited<0&&errno==EINTR);
    child=-1;
    struct stat os,es;
    if(!observed||!retired||waited<=0||!WIFEXITED(status)||WEXITSTATUS(status)!=0||
       fstat(fileno(out),&os)||fstat(fileno(err),&es)||os.st_size!=40||es.st_size!=0||
       pread(fileno(out),reply,40,0)!=40||!fixture_decode(reply,40,1,req.generation,&rep))goto done;
    pass=1;
done:
    if(in)fclose(in);
    if(out)fclose(out);
    if(err)fclose(err);
    if(created&&rmdir(cwd)!=0)pass=0;
    return pass;
}
int main(int argc,char **argv) {
    unsigned char request[41],reply[40]; unsigned wall=10000;
    if(argc!=2&&argc!=3)goto reject;
    if(argv[1][0]!='/')goto reject;
    if(argc==3) {
        char *end=NULL; errno=0;unsigned long n=strtoul(argv[2],&end,10);
        if(errno||!end||*end||n<50||n>10000)goto reject;
        wall=(unsigned)n;
    }
    size_t n=fread(request,1,sizeof(request),stdin);
    if(ferror(stdin)||!feof(stdin)||n!=40||!bounded(argv[1],wall,request,reply))goto reject;
    if(fwrite(reply,1,40,stdout)!=40||fflush(stdout)!=0)return 1;
    fputs("{\"returncode\":0,\"timeout\":false,\"stderr_bytes\":0,\"duplicate_schema_lines\":0,\"stderr_sha256\":\"e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855\"}\n",stderr);
    return 0;
reject:
    fputs("CONTROLLER_REJECTED\n",stderr);return 1;
}
