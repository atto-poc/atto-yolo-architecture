import {types} from 'node:util';
const proto=Object.getPrototypeOf(Uint8Array.prototype);
const length=Object.getOwnPropertyDescriptor(proto,'length').get;
const buffer=Object.getOwnPropertyDescriptor(proto,'buffer').get;
const aborted=Object.getOwnPropertyDescriptor(AbortSignal.prototype,'aborted').get;
export function requireOwnedView(view,expected,kind){
 const valid=kind==='rgb'?types.isUint8Array(view):kind==='tensor'?types.isFloat32Array(view):false;
 if(!valid||!Number.isSafeInteger(expected)||expected<1||length.call(view)!==expected||!types.isArrayBuffer(buffer.call(view)))throw RangeError('input extent or backing storage');
 return view;
}
export function isCancelled(signal){
 if(signal===undefined||signal===null)return false;
 if(types.isProxy(signal))throw RangeError('invalid cancellation signal');
 try{return aborted.call(signal);}catch{throw RangeError('invalid cancellation signal');}
}
