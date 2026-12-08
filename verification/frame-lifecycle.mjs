function lifecycle(){
 const assert=(v,m)=>{if(!v)throw Error(m)};
 const canReserve=(used,need,budget)=>Number.isInteger(used)&&Number.isInteger(need)&&Number.isInteger(budget)&&budget>0&&budget<=2147483647&&used>=0&&used<=budget&&need>0&&need<=budget-used;
 let cases=0,states=0,edges=0,rejected=0,stale=0,controls=0;
 for(const b of [-1,0,1,12,50331648,2147483647,2147483648])for(const u of [-1,0,1,12,50331648,b-1,b,b+1,2147483647])for(const n of [-1,0,1,12,50331648,b-1,b,b+1,2147483647]){
 const expected=b>0&&b<=2147483647&&u>=0&&n>0&&BigInt(u)+BigInt(n)<=BigInt(b);assert(canReserve(u,n,b)===expected,"reserve");cases++;
 }
 // phases 0 free, 1 queued, 2 running, 3 cancelling; generations saturate at 3 in finite explorer.
 const step=(s,a,budget,workers)=>{const [i,g,op,n]=a;const old=s[i];const used=s.reduce((x,y)=>x+y[2],0);const running=s.filter(x=>x[0]>=2).length;let v;
 if(op==="admit"&&old[0]===0&&old[1]<3&&canReserve(used,n,budget))v=[1,old[1]+1,n];
 else if(g===old[1]&&g>0){
 if(op==="dispatch"&&old[0]===1&&running<workers)v=[2,g,old[2]];
 if(op==="cancel"&&old[0]===1)v=[0,g,0];
 if(op==="cancel"&&old[0]===2)v=[3,g,old[2]];
 if(op==="finish"&&old[0]===2)v=[0,g,0];
 if(op==="ack"&&old[0]===3)v=[0,g,0];
 }
 if(!v)return s;return s.map((x,j)=>i===j?v:x);
 };
 for(let cap=1;cap<=3;cap++)for(let workers=1;workers<=cap;workers++)for(let budget=1;budget<=4;budget++){
 const initial=Array.from({length:cap},()=>[0,0,0]);const q=[initial],seen=new Set([JSON.stringify(initial)]);
 for(let k=0;k<q.length;k++){const s=q[k],used=s.reduce((a,x)=>a+x[2],0);states++;
 assert(used>=0&&used<=budget&&s.filter(x=>x[0]>=2).length<=workers&&s.every(x=>x[1]>=0&&x[1]<=3&&(x[0]===0?x[2]===0:x[1]>0&&x[2]>0)),"state");
 for(let i=0;i<cap;i++)for(const op of ["admit","dispatch","cancel","finish","ack"])for(const g of op==="admit"?[0]:[0,1,2,3])for(const n of op==="admit"?[1,2]:[0]){
 const old=s[i],next=step(s,[i,g,op,n],budget,workers);edges++;
 const nv=next[i];const delta=next.reduce((a,x)=>a+x[2],0)-used;
 assert(next.every((x,j)=>j===i||x===s[j]),"slot isolation");
 assert(nv[1]>=old[1]&&nv[1]<=3,"generation monotonic");
 if(next===s){rejected++;assert(delta===0,"reject atomic");}
 else {assert(delta===(op==="admit"?n:nv[0]===0?-old[2]:0),"byte conservation");assert(op!=="admit"||nv[1]===old[1]+1,"generation increment");}
 if(op!=="admit"&&g!==old[1]){stale++;assert(next===s,"stale ticket");}
 if(old[0]===3&&op!=="ack"){assert(next===s,"cancelled worker holds reservation");}
 const key=JSON.stringify(next);if(!seen.has(key)){seen.add(key);q.push(next);}
 }
 }
 }
 const init=[[0,0,0]];let a=step(init,[0,0,"admit",2],2,1);let b=step(a,[0,1,"dispatch",0],2,1);let c=step(b,[0,1,"cancel",0],2,1);
 assert(step(c,[0,1,"finish",0],2,1)===c,"finish after cancel");controls++;
 assert(step(c,[0,0,"admit",1],2,1)===c,"no early reuse");controls++;
 let d=step(c,[0,1,"ack",0],2,1);let e=step(d,[0,0,"admit",1],2,1);
 assert(step(e,[0,1,"cancel",0],2,1)===e,"stale cancellation");controls++;
 assert(step([[0,3,0]],[0,0,"admit",1],2,1)[0][1]===3,"no wrap");controls++;
 assert(!canReserve(2147483647,1,2147483647),"overflow control");controls++;
 return {cases,states,edges,rejected,stale,controls};
}
console.log(JSON.stringify(lifecycle()));
