#include "tensor_concurrent.h"
static void lock(concurrent_tensor*t){while(atomic_exchange_explicit(&t->gate,1,memory_order_acquire)){} }
static void unlock(concurrent_tensor*t){atomic_store_explicit(&t->gate,0,memory_order_release);}
int ct_init(concurrent_tensor*t,uint32_t id,uint32_t ceiling){if(!t||!to_init(&t->core,id,ceiling))return 0;atomic_init(&t->gate,0);t->closed=0;return 1;}
#define WRAP(name,args,body) int name args {if(!t)return 0;lock(t);int r=(body);unlock(t);return r;}
WRAP(ct_reshape,(concurrent_tensor*t,unsigned c,unsigned h,unsigned w),!t->closed&&to_reshape(&t->core,c,h,w))
WRAP(ct_acquire,(concurrent_tensor*t,int w,to_ticket*k),!t->closed&&to_acquire(&t->core,w,k))
WRAP(ct_release,(concurrent_tensor*t,to_ticket k),to_release(&t->core,k))
WRAP(ct_read,(concurrent_tensor*t,to_ticket k,unsigned c,unsigned y,unsigned x,int*v),to_read(&t->core,k,c,y,x,v))
WRAP(ct_write,(concurrent_tensor*t,to_ticket k,unsigned c,unsigned y,unsigned x,int v),to_write(&t->core,k,c,y,x,v))
int ct_close(concurrent_tensor*t){if(!t)return 0;lock(t);t->closed=1;unlock(t);return 1;}
int ct_drained(concurrent_tensor*t){if(!t)return 0;lock(t);int ok=t->closed&&!t->core.writer;for(unsigned i=0;i<TO_MAX_READERS;i++)if(t->core.readers[i])ok=0;unlock(t);return ok;}
/* Called only while the relevant owner locks are held. */
static int span(const tensor_owner*t,unsigned off,unsigned n){return off<=t->length&&n<=t->length-off;}
static int writer(const tensor_owner*t,to_ticket k){return k.owner==t->owner&&k.serial&&k.serial==t->writer;}
static int reader(const tensor_owner*t,to_ticket k){
 if(writer(t,k))return 1;
 if(k.owner!=t->owner||!k.serial)return 0;
 for(unsigned i=0;i<TO_MAX_READERS;i++)if(t->readers[i]==k.serial)return 1;
 return 0;
}
int ct_fill(concurrent_tensor*t,to_ticket k,unsigned off,unsigned n,int v){
 if(!t||v< -128||v>127)return 0;
 lock(t);int ok=writer(&t->core,k)&&span(&t->core,off,n);
 if(ok)for(unsigned i=0;i<n;i++)t->core.data[off+i]=(int8_t)v;
 unlock(t);return ok;
}
int ct_move(concurrent_tensor*t,to_ticket k,unsigned dst,unsigned src,unsigned n){
 if(!t)return 0;
 lock(t);int ok=writer(&t->core,k)&&span(&t->core,dst,n)&&span(&t->core,src,n);
 if(ok){
  if(dst>src){for(unsigned i=n;i>0;i--)t->core.data[dst+i-1]=t->core.data[src+i-1];}
  else for(unsigned i=0;i<n;i++)t->core.data[dst+i]=t->core.data[src+i];
 }
 unlock(t);return ok;
}
int ct_copy(concurrent_tensor*d,to_ticket dk,unsigned dst,concurrent_tensor*s,to_ticket sk,unsigned src,unsigned n){
 if(!d||!s||d==s||d->core.owner==s->core.owner)return 0;
 /* Owner IDs are immutable after publication; strict global lock order. */
 concurrent_tensor*a=d->core.owner<s->core.owner?d:s;
 concurrent_tensor*b=a==d?s:d;
 lock(a);lock(b);
 int ok=writer(&d->core,dk)&&reader(&s->core,sk)&&span(&d->core,dst,n)&&span(&s->core,src,n);
 if(ok)for(unsigned i=0;i<n;i++)d->core.data[dst+i]=s->core.data[src+i];
 unlock(b);unlock(a);return ok;
}
int ct_conv3(concurrent_tensor*d,to_ticket dk,concurrent_tensor*s,to_ticket sk,ct_kernel3 k,int bias){
 if(!d||!s||d==s||d->core.owner==s->core.owner||bias< -1000000||bias>1000000)return 0;
 concurrent_tensor*a=d->core.owner<s->core.owner?d:s;
 concurrent_tensor*b=a==d?s:d;
 lock(a);lock(b);
 tensor_owner *dst=&d->core,*src=&s->core;
 int ok=writer(dst,dk)&&reader(src,sk)&&src->length&&dst->c==src->c&&dst->h==src->h&&dst->w==src->w;
 if(ok)for(unsigned c=0;c<src->c;c++)for(unsigned y=0;y<src->h;y++)for(unsigned x=0;x<src->w;x++){
  int sum=bias;
  for(int ky=0;ky<3;ky++)for(int kx=0;kx<3;kx++){
   int iy=(int)y+ky-1,ix=(int)x+kx-1;
   if(iy>=0&&iy<(int)src->h&&ix>=0&&ix<(int)src->w)
    sum+=(int)src->data[(c*src->h+(unsigned)iy)*src->w+(unsigned)ix]*(int)k.weight[ky*3+kx];
  }
  dst->data[(c*src->h+y)*src->w+x]=(int8_t)(sum< -128?-128:sum>127?127:sum);
 }
 unlock(b);unlock(a);return ok;
}
int ct_conv1(concurrent_tensor*d,to_ticket dk,concurrent_tensor*s,to_ticket sk,ct_pointwise k){
 if(!d||!s||d==s||d->core.owner==s->core.owner)return 0;
 concurrent_tensor*a=d->core.owner<s->core.owner?d:s;
 concurrent_tensor*b=a==d?s:d;
 lock(a);lock(b);
 tensor_owner *dst=&d->core,*src=&s->core;
 int ok=writer(dst,dk)&&reader(src,sk)&&src->length&&dst->length&&dst->h==src->h&&dst->w==src->w;
 if(ok)for(unsigned o=0;o<dst->c;o++)if(k.bias[o]< -1000000||k.bias[o]>1000000)ok=0;
 if(ok){
  unsigned plane=src->h*src->w;
  for(unsigned o=0;o<dst->c;o++)for(unsigned p=0;p<plane;p++){
   int32_t sum=k.bias[o];
   for(unsigned i=0;i<src->c;i++)sum+=(int32_t)src->data[i*plane+p]*k.weight[o][i];
   dst->data[o*plane+p]=(int8_t)(sum< -128?-128:sum>127?127:sum);
  }
 }
 unlock(b);unlock(a);return ok;
}
static int resample(concurrent_tensor*d,to_ticket dk,concurrent_tensor*s,to_ticket sk,int up){
 if(!d||!s||d==s||d->core.owner==s->core.owner)return 0;
 concurrent_tensor*a=d->core.owner<s->core.owner?d:s;
 concurrent_tensor*b=a==d?s:d;
 lock(a);lock(b);
 tensor_owner *dst=&d->core,*src=&s->core;
 int ok=writer(dst,dk)&&reader(src,sk)&&src->length&&dst->length&&dst->c==src->c;
 if(ok)ok=up?(dst->h==2*src->h&&dst->w==2*src->w):(dst->h==src->h/2&&dst->w==src->w/2);
 if(ok)for(unsigned z=0;z<dst->c;z++)for(unsigned y=0;y<dst->h;y++)for(unsigned x=0;x<dst->w;x++){
  int v;
  if(up)v=src->data[(z*src->h+y/2)*src->w+x/2];
  else{
   unsigned i=(z*src->h+2*y)*src->w+2*x;
   v=src->data[i];
   if(src->data[i+1]>v)v=src->data[i+1];
   if(src->data[i+src->w]>v)v=src->data[i+src->w];
   if(src->data[i+src->w+1]>v)v=src->data[i+src->w+1];
  }
  dst->data[(z*dst->h+y)*dst->w+x]=(int8_t)v;
 }
 unlock(b);unlock(a);return ok;
}
int ct_pool2(concurrent_tensor*d,to_ticket dk,concurrent_tensor*s,to_ticket sk){return resample(d,dk,s,sk,0);}
int ct_up2(concurrent_tensor*d,to_ticket dk,concurrent_tensor*s,to_ticket sk){return resample(d,dk,s,sk,1);}
