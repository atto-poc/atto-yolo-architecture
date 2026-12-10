/* Trusted negative controls, not an inference implementation. */
#include <stdint.h>
#include <stdio.h>
#include <string.h>
#include <unistd.h>
#include <stdlib.h>
#include "fixture-wire.c"
#ifndef MODE
#define MODE 0
#endif
int main(void) {
    unsigned char p[41];struct fixture_frame f;
    size_t n=fread(p,1,sizeof(p),stdin);
    if(n!=40||!fixture_decode(p,n,0,0,&f))return 1;
    if(MODE==1){sleep(30);return 0;}
    if(MODE==2){fputs("diagnostic\n",stderr);}
    if(MODE==3){unsigned char b[4096]={0};for(unsigned j=0;j<300;j++)if(fwrite(b,1,sizeof(b),stdout)!=sizeof(b))return 1;return 0;}
    if(MODE==4){f.generation=f.generation==1?2:1;}
    if(MODE==5){return 7;}
    if(!fixture_encode(p,40,1,&f))return 1;
    if(MODE==6){p[12]=1;}
    if(MODE==7){return fwrite(p,1,39,stdout)==39?0:1;}
    return fwrite(p,1,40,stdout)==40?0:1;
}
