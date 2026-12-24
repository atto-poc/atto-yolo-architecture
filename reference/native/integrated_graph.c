/* Fixed 4x4 two-class graph; freestanding C reference, not Atto compiler output.
 * Results encode class*16+site; score=6 and clipped boxes are reconstructible.
 * No allocation, no mutable global state in kernel, invalid inputs do not write out. */
typedef unsigned int u32;
_Static_assert(sizeof(u32)==4,"requires 32-bit unsigned int");
static int min(int a,int b){return a<b?a:b;}
static int max(int a,int b){return a>b?a:b;}
static int overlap(int a,int b){
    if(a/16!=b/16)return 0;
    int ax=a%4,ay=(a%16)/4,bx=b%4,by=(b%16)/4;
    int ar=min(ax+2,4),ab=min(ay+2,4),br=min(bx+2,4),bb=min(by+2,4);
    int inter=max(0,min(ar,br)-max(ax,bx))*max(0,min(ab,bb)-max(ay,by));
    int area=(ar-ax)*(ab-ay)+(br-bx)*(bb-by)-inter;
    return inter*5>area;
}
int graph_infer(u32 image,int limit,int *out,int capacity){
    if(image>65535u||limit<0||limit>16||capacity<limit||capacity>16||(!out&&limit))return -1;
    int fine[2][16],coarse[2][4],fused[4][16],keep[16],n=0;
    for(int i=0;i<16;i++){int p=(int)((image>>i)&1u);fine[0][i]=p;fine[1][i]=1-p;}
    for(int c=0;c<2;c++)for(int y=0;y<2;y++)for(int x=0;x<2;x++){
        int i=y*8+x*2;coarse[c][y*2+x]=max(max(fine[c][i],fine[c][i+1]),max(fine[c][i+4],fine[c][i+5]));
    }
    for(int c=0;c<2;c++)for(int i=0;i<16;i++){
        fused[c][i]=fine[c][i];fused[c+2][i]=coarse[c][(i/8)*2+(i%4)/2];
    }
    for(int c=0;c<2;c++)for(int i=0;i<16;i++){
        int score=4*fused[c][i]+2*fused[c+2][i];
        if(score<6||n==limit)continue;
        int id=c*16+i,blocked=0;
        for(int j=0;j<n;j++)if(overlap(keep[j],id)){blocked=1;break;}
        if(!blocked)keep[n++]=id;
    }
    for(int j=0;j<n;j++)out[j]=keep[j];
    return n;
}
#ifdef WASM_ADAPTER
/* Single-call test adapter only; shared output is not a concurrent interface. */
static int result[16];
static int result_count;
int run_graph(u32 image,int limit){
    result_count=0;
    int n=graph_infer(image,limit,result,16);
    if(n>=0)result_count=n;
    return n;
}
int result_at(int i){return i>=0&&i<result_count?result[i]:-1;}
#endif
