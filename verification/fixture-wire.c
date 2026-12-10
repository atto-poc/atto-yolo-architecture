/* Fixed synthetic fixture wire codec. No host float representation dependency. */
#include <stdint.h>
#include <stddef.h>
#include <string.h>

struct fixture_frame { uint32_t generation; uint32_t bits[6]; };
static uint32_t load32(const unsigned char *p) {
    return (uint32_t)p[0] | (uint32_t)p[1]<<8 | (uint32_t)p[2]<<16 | (uint32_t)p[3]<<24;
}
static void store32(unsigned char *p, uint32_t n) {
    for (unsigned j=0;j<4;j++) p[j]=(unsigned char)(n>>(8*j));
}
static int admitted(uint32_t bits) {
    return bits==UINT32_C(0x80000000) || bits<=UINT32_C(0x3f800000);
}
static int valid_generation(uint32_t n) { return n>0 && n<=INT32_MAX; }
/* Output remains unchanged on rejection. Caller owns nonaliasing buffers. */
int fixture_decode(const unsigned char *p,size_t len,int reply,uint32_t expected,struct fixture_frame *out) {
    if (!p || !out || len!=40 || (reply!=0 && reply!=1)) return 0;
    if (memcmp(p,reply?"AVR1":"AVQ1",4)!=0 || load32(p+8)!=6 || load32(p+12)!=0) return 0;
    struct fixture_frame f={0}; f.generation=load32(p+4);
    if (!valid_generation(f.generation) || (reply && f.generation!=expected)) return 0;
    for (unsigned j=0;j<6;j++) { f.bits[j]=load32(p+16+4*j); if (!admitted(f.bits[j])) return 0; }
    *out=f; return 1;
}
int fixture_encode(unsigned char *p,size_t len,int reply,const struct fixture_frame *f) {
    if (!p || !f || len!=40 || (reply!=0 && reply!=1) || !valid_generation(f->generation)) return 0;
    for (unsigned j=0;j<6;j++) if (!admitted(f->bits[j])) return 0;
    unsigned char tmp[40]={0}; memcpy(tmp,reply?"AVR1":"AVQ1",4);
    store32(tmp+4,f->generation); store32(tmp+8,6);
    for (unsigned j=0;j<6;j++) store32(tmp+16+4*j,f->bits[j]);
    memcpy(p,tmp,40); return 1;
}
#ifdef FIXTURE_WIRE_TEST
#include <assert.h>
#include <math.h>
#include <float.h>
#include <stdio.h>
_Static_assert(sizeof(float)==4 && FLT_RADIX==2 && FLT_MANT_DIG==24 && FLT_MAX_EXP==128,"binary32 required for test oracle");
static void check(uint32_t bits) {
    float x; memcpy(&x,&bits,4);
    int want=isfinite(x)&&x>=0.0f&&x<=1.0f;
    struct fixture_frame f={1,{0,0,0,0,0,bits}},out={17,{1,2,3,4,5,6}},saved=out;
    unsigned char p[40],old[40]; memset(p,0x55,40); memcpy(old,p,40);
    assert(fixture_encode(p,40,1,&f)==want);
    if(want) { assert(fixture_decode(p,40,1,1,&out)); assert(out.generation==1&&out.bits[5]==bits); }
    else { assert(!memcmp(old,p,40)); assert(fixture_encode(p,40,1,&saved)); store32(p+36,bits); assert(!fixture_decode(p,40,1,17,&out)); assert(out.generation==saved.generation&&!memcmp(out.bits,saved.bits,sizeof(out.bits))); }
}
int main(void) {
    const uint32_t edge[]={0,1,0x007fffff,0x00800000,0x3f7fffff,0x3f800000,0x3f800001,0x7f800000,0x7fc00000,0x80000000,0x80000001,0xbf800000,0xff800000,0xffffffff};
    for(unsigned j=0;j<sizeof(edge)/sizeof(edge[0]);j++) check(edge[j]);
    uint32_t n=UINT32_C(0x12345678); for(unsigned j=0;j<1000000;j++){n=n*UINT32_C(1664525)+UINT32_C(1013904223);check(n);}
    struct fixture_frame f={65537,{0}},out={9,{0}},saved=out; unsigned char p[40];
    assert(fixture_encode(p,40,1,&f)); assert(!fixture_decode(p,40,1,1,&out));
    assert(!fixture_decode(p,39,1,65537,&out)); assert(!fixture_decode(p,41,1,65537,&out)); assert(!fixture_decode(p,40,0,0,&out));
    p[12]=1; assert(!fixture_decode(p,40,1,65537,&out)); p[12]=0;
    p[8]=7; assert(!fixture_decode(p,40,1,65537,&out)); p[8]=6;
    store32(p+4,0); assert(!fixture_decode(p,40,1,0,&out)); store32(p+4,UINT32_C(0x80000000)); assert(!fixture_decode(p,40,1,UINT32_C(0x80000000),&out));
    assert(out.generation==saved.generation&&!memcmp(out.bits,saved.bits,sizeof(out.bits)));
    puts("WIRE_PASS float_patterns=1000014 header_controls=8");
}
#endif
