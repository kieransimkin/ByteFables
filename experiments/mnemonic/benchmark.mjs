import { getPack, PACK_IDS, SIZES, plan, encodeSyntheticMnemonic, decodeSyntheticMnemonic } from './candidate.mjs';
import { createHash } from 'node:crypto';
const rows=[];
for(const id of PACK_IDS)for(const size of SIZES){
 const p=plan(getPack(id),size*8+32);let sum=0,chars=0,min=Infinity,max=0;
 for(let j=0;j<128;j++){
  const b=Uint8Array.from({length:size},(_,i)=>createHash('sha256').update(`BFM0 benchmark:${size}:${j}:${i}`).digest()[0]);
  const text=encodeSyntheticMnemonic(b,id);const story=text.split('\n')[1];
  if(!Buffer.from(decodeSyntheticMnemonic(text)).equals(Buffer.from(b)))throw Error('roundtrip');
  const n=story.split(' ').length;sum+=n;chars+=story.length;min=Math.min(min,n);max=Math.max(max,n);
 }
 rows.push({id,size,worstCaseWords:p.maxWords,min,max,meanWords:sum/128,meanChars:chars/128});
}
console.table(rows);
