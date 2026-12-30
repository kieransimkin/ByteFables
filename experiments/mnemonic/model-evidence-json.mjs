// Model-evidence serialization only. Never use for BFL genome or program IDs.
// Sorted keys and ECMAScript JSON number encoding for finite floating-point weights.
import {createHash} from 'node:crypto';

export const MODEL_HASH_ENCODING='BFL-finite-model-json/1';

export function modelJSON(value,depth=0){
 if(depth>128)throw new TypeError('Model JSON nesting exceeds bound');
 if(value===null||typeof value==='boolean'||typeof value==='string')return JSON.stringify(value);
 if(typeof value==='number'){
  if(!Number.isFinite(value))throw new TypeError('Nonfinite model number');
  return JSON.stringify(value);
 }
 if(Array.isArray(value)){
  const rows=[];
  for(let i=0;i<value.length;i++){
   if(!Object.hasOwn(value,i))throw new TypeError('Sparse model array');
   rows.push(modelJSON(value[i],depth+1));
  }
  return '['+rows.join(',')+']';
 }
 if(value&&typeof value==='object'&&(Object.getPrototypeOf(value)===Object.prototype||Object.getPrototypeOf(value)===null)){
  const keys=Object.keys(value).sort();
  if(keys.some(k=>['__proto__','prototype','constructor'].includes(k)))throw new TypeError('Forbidden model key');
  return '{'+keys.map(k=>JSON.stringify(k)+':'+modelJSON(value[k],depth+1)).join(',')+'}';
 }
 throw new TypeError('Expected finite model JSON data');
}

export function modelSHA256(model){
 return createHash('sha256').update(modelJSON(model)).digest('hex');
}
