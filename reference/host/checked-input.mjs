// Snapshot only own data properties; do not invoke accessors or custom iterators.
// Ordinary arrays/records are supported. Proxies or modified realm intrinsics are
// outside the trust boundary; this is not a JS sandbox.
export function ownData(obj,key){
 const d=Object.getOwnPropertyDescriptor(obj,key);
 if(!d||!Object.prototype.hasOwnProperty.call(d,"value"))throw RangeError("own data property required");
 return d.value;
}
export function checkedArray(a,n,accept){
 if(!Array.isArray(a)||a.length!==n)throw RangeError("array shape");
 const copy=new Array(n);
 for(let i=0;i<n;i++){const v=ownData(a,i);if(!accept(v))throw RangeError("array value");copy[i]=v;}
 return copy;
}
