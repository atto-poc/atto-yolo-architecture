import assert from 'node:assert/strict';
import {createInferenceSupervisor} from '../reference/host/inference-supervisor.mjs';
const tick=()=>new Promise(r=>setImmediate(r));
const detection={x1:0,y1:0,x2:1,y2:1,cls:1,score:250000};
let operations=0, histories=0;
for(let cap=1;cap<=3;cap++)for(let workers=1;workers<=cap;workers++)for(let seed=1;seed<=64;seed++){
 let rng=seed;const pick=n=>{rng^=rng<<13;rng^=rng>>>17;rng^=rng<<5;return (rng>>>0)%n;};
 const budget=cap*8,limit=12,queue=[],running=[],events=[],tickets=new Map(),pending=[];
 let serial=0,closed=false,used=0;
 const actual=createInferenceSupervisor({capacity:cap,workers,byteBudget:budget,maxElements:3,maxGeneration:limit,run:(input,signal)=>new Promise((resolve,reject)=>pending.push({input,signal,resolve,reject}))});
 function dispatch(){while(!closed&&running.length<workers&&queue.length)running.push(queue.shift());}
 function terminal(j,status){used-=j.bytes;events.push({id:j.id,status});}
 function cancel(id){let i=queue.findIndex(j=>j.id===id);if(i>=0){terminal(queue.splice(i,1)[0],'cancelled');return true;}let j=running.find(j=>j.id===id);if(!j||j.cancelled)return false;j.cancelled=true;return true;}
 function poll(){const x=actual.poll(),y=events.shift()??null;assert.equal(x?.ticket.generation??null,y?.id??null);assert.equal(x?.status??null,y?.status??null);if(x)assert.deepEqual(x.boxes,x.status==='completed'?[detection]:[]);}
 for(let step=0;step<96;step++){
  let op=pick(6);if(op===5&&step<72)op=0;
  if(op===0){const n=1+pick(3),bytes=n*4;const eligible=!closed&&queue.length+running.length+events.length<cap&&serial<limit&&used+bytes<=budget;const input=new Float32Array(n).fill(.25);const t=actual.submit(input);assert.equal(!!t,eligible);if(eligible){serial++;assert.equal(t.generation,serial);tickets.set(serial,t);queue.push({id:serial,bytes,cancelled:false});used+=bytes;dispatch();}}
  else if(op===1){const id=1+pick(limit);assert.equal(actual.cancel(tickets.get(id)),cancel(id));}
  else if(op===2&&running.length){const i=pick(running.length),j=running.splice(i,1)[0],p=pending.splice(i,1)[0];assert.equal(p.signal.aborted,j.cancelled);assert.equal(p.input.byteLength,j.bytes);p.resolve([detection]);terminal(j,j.cancelled?'cancelled':'completed');dispatch();}
  else if(op===3&&running.length){const i=pick(running.length),j=running.splice(i,1)[0],p=pending.splice(i,1)[0];p.reject(Error('worker'));terminal(j,j.cancelled?'cancelled':'failed');dispatch();}
  else if(op===5){actual.close();closed=true;for(const id of tickets.keys())cancel(id);}
  else poll();
  await tick();assert.deepEqual(actual.snapshot(),{used,active:running.length,queued:queue.length,jobs:queue.length+running.length,events:events.length,generation:serial,closed});assert.equal(pending.length,running.length);operations++;
 }
 actual.close();closed=true;for(const id of tickets.keys())cancel(id);while(running.length){const j=running.shift();pending.shift().resolve([detection]);terminal(j,'cancelled');}await tick();while(events.length)poll();assert.equal(actual.poll(),null);assert.equal(actual.snapshot().used,0);histories++;
}
console.log(JSON.stringify({histories,operations,oracle:'independent queue/running/event model'}));
