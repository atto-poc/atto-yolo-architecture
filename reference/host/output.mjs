import {types} from 'node:util';
const proto=Object.getPrototypeOf(Float32Array.prototype);
const length=Object.getOwnPropertyDescriptor(proto,'length').get;
const buffer=Object.getOwnPropertyDescriptor(proto,'buffer').get;
const detached=Object.getOwnPropertyDescriptor(ArrayBuffer.prototype,'detached')?.get;
const resizable=Object.getOwnPropertyDescriptor(ArrayBuffer.prototype,'resizable')?.get;
// Trusted Node 22 intrinsics; no callbacks while synchronously decoding.
// Empty fixed storage is valid; detached and resizable storage are not.
export function requireOutputView(data,expected){
 if(!detached||!resizable||!Number.isSafeInteger(expected)||expected<0||expected>4259840||!types.isFloat32Array(data)||length.call(data)!==expected)throw RangeError('output extent');
 const backing=buffer.call(data);
 if(!types.isArrayBuffer(backing)||detached.call(backing)||resizable.call(backing))throw RangeError('output backing storage');
 return data;
}
export function readOutputShape(dims,rank){
 if((rank!==2&&rank!==3)||types.isProxy(dims)||!Array.isArray(dims)||Object.getPrototypeOf(dims)!==Array.prototype||Object.getOwnPropertyDescriptor(dims,'length').value!==rank)throw RangeError('output shape');
 const result=[];
 for(let i=0;i<rank;i++){
  const d=Object.getOwnPropertyDescriptor(dims,String(i));
  if(!d||!Object.hasOwn(d,'value')||!Number.isSafeInteger(d.value)||d.value<0)throw RangeError('output dimension');
  result.push(d.value);
 }
 return result;
}
