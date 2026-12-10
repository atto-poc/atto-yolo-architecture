/* Experimental fixed ONNX fixture, official typed API. No arbitrary model input. */
#include <onnxruntime_c_api.h>
#include <stdio.h>
#include <stdint.h>
#include <string.h>
#include <float.h>
#include "fixture-wire.c"
#include "fixture-model.h"
_Static_assert(sizeof(float)==4 && FLT_RADIX==2 && FLT_MANT_DIG==24 && FLT_MAX_EXP==128,"IEEE binary32 required");
static int checked(const OrtApi *api,OrtStatus *s) {
    if(!s)return 1;
    fprintf(stderr,"ORT: %s\n",api->GetErrorMessage(s));
    api->ReleaseStatus(s); return 0;
}
#define CHECK(call) do { if(!checked(api,(call)))goto done; } while(0)
static int infer(struct fixture_frame *frame) {
    const OrtApiBase *base=OrtGetApiBase();
    if(!base||strcmp(base->GetVersionString(),"1.21.0")!=0)return 0;
    const OrtApi *api=base->GetApi(21); if(!api)return 0;
    OrtEnv *env=NULL; OrtSessionOptions *opts=NULL; OrtSession *session=NULL;
    OrtMemoryInfo *mem=NULL; OrtValue *input=NULL,*output=NULL;
    OrtTensorTypeAndShapeInfo *info=NULL;
    float data[6]; memcpy(data,frame->bits,sizeof(data));
    const int64_t shape[4]={1,3,1,2}; int64_t dims[2]={0};
    const char *names[1]={"images"},*outs[1]={"detections"};
    size_t count=0,rank=0; ONNXTensorElementDataType type=ONNX_TENSOR_ELEMENT_DATA_TYPE_UNDEFINED;
    void *ptr=NULL; int pass=0;
    CHECK(api->CreateEnv(ORT_LOGGING_LEVEL_ERROR,"atto-fixture",&env));
    CHECK(api->CreateSessionOptions(&opts));
    CHECK(api->SetIntraOpNumThreads(opts,1));
    CHECK(api->SetInterOpNumThreads(opts,1));
    CHECK(api->SetSessionGraphOptimizationLevel(opts,ORT_DISABLE_ALL));
    CHECK(api->CreateSessionFromArray(env,fixture_model,sizeof(fixture_model),opts,&session));
    CHECK(api->SessionGetInputCount(session,&count)); if(count!=1)goto done;
    CHECK(api->SessionGetOutputCount(session,&count)); if(count!=1)goto done;
    CHECK(api->CreateCpuMemoryInfo(OrtArenaAllocator,OrtMemTypeDefault,&mem));
    CHECK(api->CreateTensorWithDataAsOrtValue(mem,data,sizeof(data),shape,4,ONNX_TENSOR_ELEMENT_DATA_TYPE_FLOAT,&input));
    const OrtValue *inputs[1]={input};
    CHECK(api->Run(session,NULL,names,inputs,1,outs,1,&output));
    CHECK(api->GetTensorTypeAndShape(output,&info));
    CHECK(api->GetTensorElementType(info,&type));
    CHECK(api->GetDimensionsCount(info,&rank));
    CHECK(api->GetTensorShapeElementCount(info,&count));
    if(type!=ONNX_TENSOR_ELEMENT_DATA_TYPE_FLOAT||rank!=2||count!=6)goto done;
    CHECK(api->GetDimensions(info,dims,2)); if(dims[0]!=1||dims[1]!=6)goto done;
    CHECK(api->GetTensorMutableData(output,&ptr)); if(!ptr)goto done;
    uint32_t result[6]; memcpy(result,ptr,sizeof(result));
    for(unsigned j=0;j<6;j++)if(!admitted(result[j]))goto done;
    memcpy(frame->bits,result,sizeof(result)); pass=1;
done:
    if(info)api->ReleaseTensorTypeAndShapeInfo(info);
    if(output)api->ReleaseValue(output);
    if(input)api->ReleaseValue(input);
    if(mem)api->ReleaseMemoryInfo(mem);
    if(session)api->ReleaseSession(session);
    if(opts)api->ReleaseSessionOptions(opts);
    if(env)api->ReleaseEnv(env);
    return pass;
}
int main(void) {
    unsigned char request[41],reply[40]; struct fixture_frame frame;
    size_t n=fread(request,1,sizeof(request),stdin);
    if(ferror(stdin)||!feof(stdin)||!fixture_decode(request,n,0,0,&frame)||
       !infer(&frame)||!fixture_encode(reply,sizeof(reply),1,&frame)){
        fputs("WORKER_REJECTED\n",stderr);return 1;
    }
    return fwrite(reply,1,sizeof(reply),stdout)==sizeof(reply)&&fflush(stdout)==0?0:1;
}
