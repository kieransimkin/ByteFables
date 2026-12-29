// Host-side rank allocation diagnostic, not a native codec or security certificate.
import assert from 'node:assert/strict';
import {compareEncodings} from './encoding-stability.mjs';
export const ALLOCATIONS=Object.freeze(['native-spread','direct','payload-block-spread']);
export const FACTORS=Object.freeze(['checksumOnly','grammarOnly','both','checksumGivenGrammar','grammarGivenChecksum']);
function domain(capacity,payloadCount,tagCount){
 assert.ok([capacity,payloadCount,tagCount].every(x=>typeof x==='bigint'&&x>0n));
 assert.ok(capacity>=payloadCount*tagCount);
 return capacity/tagCount;
}
// Both alternatives preserve all payload and tag bits. Block-spread uses
// disjoint aligned tag-sized intervals; unused rank blocks are rejected.
export function allocateRank(mode,capacity,payloadCount,tagCount,frame){
 const blocks=domain(capacity,payloadCount,tagCount),limit=payloadCount*tagCount;
 assert.ok(['direct','payload-block-spread'].includes(mode));
 assert.ok(typeof frame==='bigint'&&frame>=0n&&frame<limit);
 if(mode==='direct')return frame;
 const p=frame/tagCount,t=frame%tagCount;
 return (p*blocks/payloadCount)*tagCount+t;
}
export function invertRank(mode,capacity,payloadCount,tagCount,rank){
 const blocks=domain(capacity,payloadCount,tagCount),limit=payloadCount*tagCount;
 assert.ok(['direct','payload-block-spread'].includes(mode));
 assert.equal(typeof rank,'bigint');
 if(rank<0n||rank>=capacity)return null;
 if(mode==='direct')return rank<limit?rank:null;
 const b=rank/tagCount,t=rank%tagCount;
 if(b>=blocks)return null;
 // Largest p for which floor(p*blocks/payloadCount)<=b.
 const p=((b+1n)*payloadCount-1n)/blocks;
 if(p>=payloadCount||p*blocks/payloadCount!==b)return null;
 return p*tagCount+t;
}
export function probeRankAllocation(base,candidate,payload){
 assert.match(payload,/^(?:[a-f0-9]{64}|[a-f0-9]{66})$/);
 const size=BigInt(payload.length/2),P=1n<<(size*8n),Q=1n<<32n;
 const info=codec=>{
  const words=codec.run('wordsFor',[size]).value,capacity=codec.run('mixCapacity',[words]).value,tag=codec.run('checksum',[payload]).value;
  assert.match(tag,/^[a-f0-9]{8}$/);domain(capacity,P,Q);
  return {codec,words,capacity,tag};
 };
 const a=info(base),b=info(candidate);
 assert.equal(a.capacity,b.capacity,'Panel must preserve cardinality');
 assert.equal(a.words,b.words);
 function at(row,tag,mode){
  const {codec,words,capacity}=row,frame=BigInt('0x'+payload+tag);
  let rank;
  if(mode==='native-spread'){
   rank=codec.run('mapRank',[size,frame]).value;
   assert.deepEqual(codec.run('unmapRank',[size,rank]).value,{tag:'some',value:frame});
  }else{
   rank=allocateRank(mode,capacity,P,Q,frame);
   assert.equal(invertRank(mode,capacity,P,Q,rank),frame);
  }
  assert.ok(rank>=0n&&rank<capacity);
  const result=codec.run('mixUnrank',[words,rank]).value;assert.equal(result.tag,'some');
  assert.deepEqual(codec.run('mixRank',[words,result.value]).value,{tag:'some',value:rank});
  return result.value;
 }
 const result={};
 for(const mode of ALLOCATIONS){
  const ref=at(a,a.tag,mode),co=at(a,b.tag,mode),go=at(b,a.tag,mode),both=at(b,b.tag,mode);
  if(mode==='native-spread')for(const [row,text] of [[a,ref],[b,both]]){
   assert.deepEqual(row.codec.run('encode',[payload]).value,{tag:'some',value:text});
   assert.deepEqual(row.codec.run('decode',[text]).value,{tag:'some',value:payload});
  }
  result[mode]={checksumOnly:compareEncodings(ref,co),grammarOnly:compareEncodings(ref,go),both:compareEncodings(ref,both),checksumGivenGrammar:compareEncodings(go,both),grammarGivenChecksum:compareEncodings(co,both)};
 }
 return {checksumChanged:a.tag!==b.tag,...result};
}
