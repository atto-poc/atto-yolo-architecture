import {requireOutputView,readOutputShape} from './output.mjs';
import {requireOwnedView,isCancelled} from './input.mjs';
import {decodeRaw} from './raw-yolo.mjs';
// Explicit decoded-detection model ABI; not a raw Ultralytics head decoder.
export function validateProfile(p){
 if(!p||typeof p!=="object")throw RangeError("profile");
 const {width,height,maxRows,classes,inputName,outputName,sha256,format='decoded',maxAnchors,confidence}=p;
 if(!['decoded','raw-cxcywh-v1'].includes(format)||format==='raw-cxcywh-v1'&&(!Number.isInteger(maxAnchors)||maxAnchors<1||maxAnchors>16384||!Number.isInteger(confidence)||confidence<0||confidence>1000000||classes>256))throw RangeError('output profile');
 if(![width,height].every(x=>Number.isInteger(x)&&x>=1&&x<=2048)||!Number.isInteger(maxRows)||maxRows<1||maxRows>1024||!Number.isInteger(classes)||classes<1||classes>65536||typeof inputName!=="string"||!inputName||typeof outputName!=="string"||!outputName||inputName===outputName||typeof sha256!=="string"||!/^[a-f0-9]{64}$/.test(sha256))throw RangeError("profile");
 return Object.freeze({width,height,maxRows,classes,inputName,outputName,sha256,format,maxAnchors,confidence});
}
export function decodeRows(data,rows,p){
 if(!Number.isInteger(rows)||rows<0||rows>1024||rows>p.maxRows)throw RangeError("output extent");
 requireOutputView(data,6*rows);
 const boxes=[];
 for(let i=0;i<rows;i++){
 const o=6*i,x1=data[o],y1=data[o+1],x2=data[o+2],y2=data[o+3],score=data[o+4],cls=data[o+5];
 if(![x1,y1,x2,y2,score,cls].every(Number.isFinite)||![x1,y1,x2,y2,cls].every(Number.isInteger)||x1<0||y1<0||x2>p.width||y2>p.height||x1>=x2||y1>=y2||score<0||score>1||cls<0||cls>=p.classes)throw RangeError("invalid model row");
 boxes.push({x1,y1,x2,y2,score:Math.round(score*1000000),cls});
 }
 return boxes;
}
export function makeAdapter(session,Tensor,profile,nms){
 const p=validateProfile(profile);
 if(!session||!Array.isArray(session.inputNames)||session.inputNames.length!==1||session.inputNames[0]!==p.inputName||!Array.isArray(session.outputNames)||session.outputNames.length!==1||session.outputNames[0]!==p.outputName||typeof session.run!=="function"||typeof session.release!=="function"||typeof Tensor!=="function")throw RangeError("session interface");
 let busy=false,closed=false;
 return Object.freeze({
 async infer(input,threshold=50,signal){
 if(closed||busy)throw Error("adapter unavailable");
 busy=true;
 try{
 requireOwnedView(input,3*p.width*p.height,"tensor");
 if(!Number.isInteger(threshold)||threshold<0||threshold>100)throw RangeError("threshold");
 if(isCancelled(signal))throw Error("cancelled");
 // Copy to prevent caller mutation while the runtime owns the input.
 const owned=new Float32Array(input);
 for(const x of owned)if(!Number.isFinite(x)||x<0||x>1)throw RangeError("input domain");
 const feeds=Object.create(null);feeds[p.inputName]=new Tensor("float32",owned,[1,3,p.height,p.width]);
 const outputs=await session.run(feeds,[p.outputName]);
 if(isCancelled(signal))throw Error("cancelled");
 const out=outputs?.[p.outputName];
 if(!out||out.type!=="float32")throw RangeError("output signature");
 let boxes;
 if(p.format==="raw-cxcywh-v1")boxes=decodeRaw(out.data,out.dims,p);
 else {const dims=readOutputShape(out.dims,2);if(dims[1]!==6)throw RangeError("output signature");boxes=decodeRows(out.data,dims[0],p);}
 if(boxes.length>p.maxRows)throw RangeError("profile candidate cap");
 return nms(boxes,threshold).map(i=>Object.freeze({...boxes[i]}));
 }finally{busy=false;}
 },
 async close(){if(busy)throw Error("adapter busy");if(closed)return;closed=true;await session.release();}
 });
}
