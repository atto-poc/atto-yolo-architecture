// Executable host reference, not Atto runtime or device-fence proof.
export function buildSupervisor(capacity,workers,budget,allocate=(n)=>new Uint8Array(n),maxGeneration=2147483647){
 const int=(n)=>Number.isInteger(n);
 if(!int(capacity)||capacity<1||capacity>64||!int(workers)||workers<1||workers>capacity||!int(budget)||budget<1||budget>2147483647||!int(maxGeneration)||maxGeneration<1||maxGeneration>2147483647)throw RangeError("configuration");
 const slots=Array.from({length:capacity},()=>({phase:0,generation:0,bytes:0,buffer:null,ticket:null}));
 let used=0,active=0,busy=false;
 const atomic=(f)=>{if(busy)return null;busy=true;try{return f()}finally{busy=false}};
 // Identity is checked without reading caller-controlled ticket properties.
 const lookup=(ticket)=>ticket!==null&&typeof ticket==="object"?slots.find(s=>s.ticket===ticket)??null:null;
 // An allocation hook is not a transfer of exclusive ownership. Copy its
 // bytes into private ordinary storage, rejecting shared or spoofed views.
 // Logical credits account for retained bytes, not transient allocator storage.
 const typed=Object.getPrototypeOf(Uint8Array.prototype);
 const tag=Object.getOwnPropertyDescriptor(typed,Symbol.toStringTag).get;
 const length=Object.getOwnPropertyDescriptor(typed,"byteLength").get;
 const backing=Object.getOwnPropertyDescriptor(typed,"buffer").get;
 const ordinaryLength=Object.getOwnPropertyDescriptor(ArrayBuffer.prototype,"byteLength").get;
 const copyFrom=Uint8Array.prototype.set;
 const privateBuffer=(b,n)=>{
  if(tag.call(b)!=="Uint8Array"||length.call(b)!==n)throw Error("allocation contract");
  ordinaryLength.call(backing.call(b)); // SharedArrayBuffer is not ordinary storage.
  const owned=new Uint8Array(n);copyFrom.call(owned,b);return owned;
 };
 const release=(s)=>{if(s.phase>=2)active--;used-=s.bytes;s.bytes=0;s.buffer=null;s.ticket=null;s.phase=0};
 return Object.freeze({
 admit(n){return atomic(()=>{if(!int(n)||n<=0||n>budget-used)return null;const i=slots.findIndex(s=>s.phase===0&&s.generation<maxGeneration);if(i<0)return null;const s=slots[i];let owned;try{owned=privateBuffer(allocate(n),n);}catch{s.generation++;return null;}s.generation++;const ticket=Object.freeze({slot:i,generation:s.generation});used+=n;s.bytes=n;s.phase=1;s.buffer=owned;s.ticket=ticket;return ticket;});},
 dispatch(ticket){return atomic(()=>{const s=lookup(ticket);if(!s||s.phase!==1||active>=workers)return false;s.phase=2;active++;return true;});},
 cancel(ticket){return atomic(()=>{const s=lookup(ticket);if(!s||s.phase!==1&&s.phase!==2)return false;if(s.phase===1)release(s);else s.phase=3;return true;});},
 finish(ticket){return atomic(()=>{const s=lookup(ticket);if(!s||s.phase!==2)return false;release(s);return true;});},
 ack(ticket){return atomic(()=>{const s=lookup(ticket);if(!s||s.phase!==3)return false;release(s);return true;});},
 write(ticket,index,value){return atomic(()=>{const s=lookup(ticket);if(!s||s.phase!==2||!int(index)||index<0||index>=s.bytes||!int(value)||value<0||value>255)return false;s.buffer[index]=value;return true;});},
 read(ticket,index){return atomic(()=>{const s=lookup(ticket);if(!s||s.phase!==2||!int(index)||index<0||index>=s.bytes)return null;return s.buffer[index];});},
 snapshot(){return Object.freeze({used,active,slots:Object.freeze(slots.map(s=>Object.freeze({phase:s.phase,generation:s.generation,bytes:s.bytes})))});}
 });
}
