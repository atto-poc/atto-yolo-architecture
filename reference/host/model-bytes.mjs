import {open} from 'node:fs/promises';
import {constants} from 'node:fs';
import {createHash,timingSafeEqual} from 'node:crypto';
// POSIX-only hardened loader. Fail closed where nonblocking/no-follow flags are absent.
// The digest identifies approved bytes; the caller must trust the model and runtime.
export async function readVerifiedModel(path,digest,maxBytes=134217728){
 if(typeof path!=='string'||!path||typeof digest!=='string'||!/^[0-9a-f]{64}$/.test(digest)||!Number.isInteger(maxBytes)||maxBytes<1||maxBytes>268435456)throw new RangeError('model configuration');
 if(!constants.O_NOFOLLOW||!constants.O_NONBLOCK)throw new Error('safe open flags unavailable');
 const fd=await open(path,constants.O_RDONLY|constants.O_NOFOLLOW|constants.O_NONBLOCK);
 try{
  const stat=await fd.stat();if(!stat.isFile()||stat.size<1||stat.size>maxBytes)throw new RangeError('model size or type');
  const bytes=Buffer.alloc(stat.size);let offset=0;
  while(offset<bytes.length){const {bytesRead}=await fd.read(bytes,offset,bytes.length-offset,offset);if(!bytesRead)throw new Error('short model');offset+=bytesRead;}
  const extra=Buffer.alloc(1);if((await fd.read(extra,0,1,offset)).bytesRead!==0)throw new Error('model grew');
  if(!timingSafeEqual(createHash('sha256').update(bytes).digest(),Buffer.from(digest,'hex')))throw new Error('model digest mismatch');
  return bytes;
 }finally{await fd.close();}
}
