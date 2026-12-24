#include "tensor_graph.h"
static int prepare(concurrent_tensor*t,to_ticket*k,unsigned c,unsigned h,unsigned w){
 return ct_reshape(t,c,h,w)&&ct_acquire(t,1,k);
}
int ct_graph(concurrent_tensor*d,to_ticket dk,concurrent_tensor*s,to_ticket sk,uint32_t id){
 if(!d||!s||d==s||d->core.owner==s->core.owner||!id||id>UINT32_MAX-2)return 0;
 for(unsigned i=0;i<3;i++)if(id+i==d->core.owner||id+i==s->core.owner)return 0;
 concurrent_tensor a,b,c;to_ticket ak,bk,ck;
 if(!ct_init(&a,id,16)||!ct_init(&b,id+1,16)||!ct_init(&c,id+2,16))return 0;
 /* A: source snapshot. B: depthwise correlation. C: pooled B. */
 if(!prepare(&a,&ak,1,4,4)||!ct_requant(&a,ak,s,sk,1,0,0)||
    !prepare(&b,&bk,1,4,4)||!ct_conv3(&b,bk,&a,ak,(ct_kernel3){{0,-1,0,0,2,1,0,0,0}},-1)||
    !prepare(&c,&ck,1,2,2)||!ct_pool2(&c,ck,&b,bk))return 0;
 /* A is dead: reuse for upsampling. C is dead after upsampling: reuse for fusion. */
 if(!ct_release(&a,ak)||!prepare(&a,&ak,1,4,4)||!ct_up2(&a,ak,&c,ck)||
    !ct_release(&c,ck)||!prepare(&c,&ck,2,4,4)||!ct_concat(&c,ck,&b,bk,&a,ak))return 0;
 /* B is dead: reuse for pointwise mixing. Only the last operation touches d. */
 ct_pointwise k={0};k.weight[0][0]=3;k.weight[0][1]=-2;k.weight[1][0]=-2;k.weight[1][1]=3;k.bias[0]=1;k.bias[1]=-1;
 if(!ct_release(&b,bk)||!prepare(&b,&bk,2,4,4)||!ct_conv1(&b,bk,&c,ck,k))return 0;
 return ct_requant(d,dk,&b,bk,3,1,-2);
}
