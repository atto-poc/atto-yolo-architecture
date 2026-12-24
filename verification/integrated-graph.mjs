import {infer} from '../reference/host/integrated-graph.mjs';
function verify(infer){
 let images=0,outputs=0,limits=0,negative=0;
 const check=(x,m)=>{if(!x)throw Error(m)};
 const same=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
 for(let bits=0;bits<65536;bits++){
 const a=Array.from({length:16},(_,i)=>(bits>>>i)&1),candidates=[];
 // Direct semantic oracle: a positive site scores 6 because it is itself included in the coarse max.
 for(let cls=0;cls<2;cls++)for(let i=0;i<16;i++)if(a[i]===1-cls){const x=i%4,y=i>>2;candidates.push({x1:x,y1:y,x2:Math.min(x+2,4),y2:Math.min(y+2,4),cls,score:6});}
 const keep=[];
 for(const b of candidates){const suppress=keep.some(k=>{if(k.cls!==b.cls)return false;let intersection=0,union=0;for(let y=0;y<4;y++)for(let x=0;x<4;x++){const u=x>=k.x1&&x<k.x2&&y>=k.y1&&y<k.y2,v=x>=b.x1&&x<b.x2&&y>=b.y1&&y<b.y2;if(u&&v)intersection++;if(u||v)union++;}return intersection*5>union});if(!suppress)keep.push(b);}
 const got=infer(a);check(same(got,keep),"full graph mismatch");images++;outputs+=got.length;
 if(bits%257===0)for(const lim of [0,1,3,8,16]){check(same(infer(a,lim),keep.slice(0,lim)),"output cap");limits++;}
 }
 for(const f of [()=>infer([]),()=>infer(Array(16)),()=>infer(Array(16).fill(2)),()=>infer(Array(16).fill(0),17),()=>infer(Array(16).fill(0),-1),()=>infer(Array(16).fill(0),0.5)]){let ok=false;try{f()}catch(e){ok=e instanceof RangeError}check(ok,"invalid graph accepted");negative++;}
 const input=Array(16).fill(1);input[Symbol.iterator]=()=>{throw Error("unexpected iterator")};check(same(infer(input),infer(Array(16).fill(1))),"iterator bypass");
 return {images,outputs,limits,negative,iteratorControl:1};
}
console.log(JSON.stringify(verify(infer)));
