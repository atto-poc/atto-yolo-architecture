// Executable host reference, not Atto runtime or device-fence proof.
export function buildSupervisor(capacity,workers,budget,allocate=(n)=>new Uint8Array(n),maxGeneration=2147483647){
 const int=(n)=>Number.isInteger(n);
 if(!int(capacity)||capacity<1||capacity>64||!int(workers)||workers<1||workers>capacity||!int(budget)||budget<1||budget>2147483647||!int(maxGeneration)||maxGeneration<1||maxGeneration>2147483647)throw RangeError("configuration");
 const slots=Array.from({length:capacity},()=>({phase:0,generation:0,bytes:0,buffer:null,ticket:null}));
 let used=0,active=0,busy=false;
 const atomic=(f)=>{if(busy)return null;busy=true;try{return f()}finally{busy=false}};
 const lookup=(ticket)=>ticket&&int(ticket.slot)&&ticket.slot>=0&&ticket.slot<capacity&&slots[ticket.slot].ticket===ticket?slots[ticket.slot]:null;
 const release=(s)=>{if(s.phase>=2)active--;used-=s.bytes;s.bytes=0;s.buffer=null;s.ticket=null;s.phase=0};
 return Object.freeze({
 admit(n){return atomic(()=>{if(!int(n)||n<=0||n>budget-used)return null;const i=slots.findIndex(s=>s.phase===0&&s.generation<maxGeneration);if(i<0)return null;const s=slots[i];s.generation++;used+=n;s.bytes=n;s.phase=1;try{const b=allocate(n);if(!(b instanceof Uint8Array)||b.byteLength!==n)throw Error("allocation contract");s.buffer=b;}catch{release(s);return null;}const ticket=Object.freeze({slot:i,generation:s.generation});s.ticket=ticket;return ticket;});},
 dispatch(ticket){return atomic(()=>{const s=lookup(ticket);if(!s||s.phase!==1||active>=workers)return false;s.phase=2;active++;return true;});},
 cancel(ticket){return atomic(()=>{const s=lookup(ticket);if(!s||s.phase!==1&&s.phase!==2)return false;if(s.phase===1)release(s);else s.phase=3;return true;});},
 finish(ticket){return atomic(()=>{const s=lookup(ticket);if(!s||s.phase!==2)return false;release(s);return true;});},
 ack(ticket){return atomic(()=>{const s=lookup(ticket);if(!s||s.phase!==3)return false;release(s);return true;});},
 write(ticket,index,value){return atomic(()=>{const s=lookup(ticket);if(!s||s.phase!==2||!int(index)||index<0||index>=s.bytes||!int(value)||value<0||value>255)return false;s.buffer[index]=value;return true;});},
 read(ticket,index){return atomic(()=>{const s=lookup(ticket);if(!s||s.phase!==2||!int(index)||index<0||index>=s.bytes)return null;return s.buffer[index];});},
 snapshot(){return Object.freeze({used,active,slots:Object.freeze(slots.map(s=>Object.freeze({phase:s.phase,generation:s.generation,bytes:s.bytes})))});}
 });
}
