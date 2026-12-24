#include "tensor_owner.h"
static unsigned size(unsigned c,unsigned h,unsigned w){return c>=1&&c<=16&&h>=1&&h<=64&&w>=1&&w<=64?c*h*w:0;}
int to_offset(unsigned c,unsigned h,unsigned w,unsigned z,unsigned y,unsigned x,unsigned*out){
 if(!out||!size(c,h,w)||z>=c||y>=h||x>=w)return 0;
 *out=(z*h+y)*w+x;return 1;
}
int to_init(tensor_owner*t,uint32_t owner,uint32_t ceiling){
 if(!t||!owner||!ceiling)return 0;
 t->owner=owner;t->next=0;t->ceiling=ceiling;t->writer=0;t->c=t->h=t->w=t->length=0;
 for(unsigned i=0;i<TO_MAX_READERS;i++)t->readers[i]=0;
 for(unsigned i=0;i<TO_CAPACITY;i++)t->data[i]=0;
 return 1;
}
int to_reshape(tensor_owner*t,unsigned c,unsigned h,unsigned w){
 unsigned n=size(c,h,w);if(!t||!t->owner||!n||t->writer)return 0;
 for(unsigned i=0;i<TO_MAX_READERS;i++)if(t->readers[i])return 0;
 for(unsigned i=0;i<n;i++)t->data[i]=0;
 t->c=c;t->h=h;t->w=w;t->length=n;return 1;
}
int to_acquire(tensor_owner*t,int write,to_ticket*out){
 if(!t||!out||!t->owner||!t->length||(write!=0&&write!=1)||t->writer||t->next>=t->ceiling)return 0;
 unsigned slot=TO_MAX_READERS;
 for(unsigned i=0;i<TO_MAX_READERS;i++){
  if(write&&t->readers[i])return 0;
  if(!t->readers[i]&&slot==TO_MAX_READERS)slot=i;
 }
 if(!write&&slot==TO_MAX_READERS)return 0;
 uint32_t id=++t->next;
 if(write)t->writer=id;else t->readers[slot]=id;
 *out=(to_ticket){t->owner,id};return 1;
}
static int authorized(const tensor_owner*t,to_ticket k,int write){
 if(!t||!k.owner||k.owner!=t->owner||!k.serial)return 0;
 if(t->writer==k.serial)return 1;
 if(!write)for(unsigned i=0;i<TO_MAX_READERS;i++)if(t->readers[i]==k.serial)return 1;
 return 0;
}
int to_release(tensor_owner*t,to_ticket k){
 if(!authorized(t,k,0))return 0;
 if(t->writer==k.serial)t->writer=0;
 else for(unsigned i=0;i<TO_MAX_READERS;i++)if(t->readers[i]==k.serial){t->readers[i]=0;break;}
 return 1;
}
int to_read(const tensor_owner*t,to_ticket k,unsigned z,unsigned y,unsigned x,int*out){
 unsigned i;if(!out||!authorized(t,k,0)||!to_offset(t->c,t->h,t->w,z,y,x,&i))return 0;
 *out=t->data[i];return 1;
}
int to_write(tensor_owner*t,to_ticket k,unsigned z,unsigned y,unsigned x,int v){
 unsigned i;if(v< -128||v>127||!authorized(t,k,1)||!to_offset(t->c,t->h,t->w,z,y,x,&i))return 0;
 t->data[i]=(int8_t)v;return 1;
}
