import {types} from 'node:util';
const proto=Object.getPrototypeOf(Uint8Array.prototype);
const length=Object.getOwnPropertyDescriptor(proto,'length').get;
const buffer=Object.getOwnPropertyDescriptor(proto,'buffer').get;
// Node 22 uses an own symbol-backed boolean for cancellation. Discover it on
// a private probe; fail closed on a different representation. This is not
// an unforgeable brand: the signal producer is trusted, not its properties.
const probe=new AbortController();
const before=Object.getOwnPropertyDescriptors(probe.signal);
probe.abort();
const after=Object.getOwnPropertyDescriptors(probe.signal);
const keys=Object.getOwnPropertySymbols(before).filter(k=>before[k].value===false&&after[k]?.value===true);
const abortKey=keys.length===1?keys[0]:null;
export function requireOwnedView(view,expected,kind){
 const valid=kind==='rgb'?types.isUint8Array(view):kind==='tensor'?types.isFloat32Array(view):false;
 if(!valid||!Number.isSafeInteger(expected)||expected<1||length.call(view)!==expected||!types.isArrayBuffer(buffer.call(view)))throw RangeError('input extent or backing storage');
 return view;
}
export function isCancelled(signal){
 if(signal===undefined||signal===null)return false;
 if(!abortKey||typeof signal!=='object'||types.isProxy(signal)||Object.getPrototypeOf(signal)!==AbortSignal.prototype)throw RangeError('invalid cancellation signal');
 const d=Object.getOwnPropertyDescriptor(signal,abortKey);
 if(!d||typeof d.value!=='boolean')throw RangeError('invalid cancellation signal');
 return d.value;
}
