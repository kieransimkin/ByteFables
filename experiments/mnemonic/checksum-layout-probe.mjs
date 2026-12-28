// Read-only frame-layout probes. These do not create or validate a new codec.
import assert from 'node:assert/strict';
import {compareEncodings} from './encoding-stability.mjs';
export function probeRankLayout(base,candidate,payload){
 assert.match(payload,/^(?:[a-f0-9]{64}|[a-f0-9]{66})$/);
 const size=BigInt(payload.length/2);
 const tag=codec=>{const t=codec.run('checksum',[payload]).value;assert.match(t,/^[a-f0-9]{8}$/);return t;};
 const b=tag(base),c=tag(candidate);
 const result={};
 for(const layout of ['prefix','suffix']){
  function at(codec,checksum){
   const frame=layout==='prefix'?checksum+payload:payload+checksum;
   const x=BigInt('0x'+frame),words=codec.run('wordsFor',[size]).value;
   const rank=codec.run('mapRank',[size,x]).value;
   const r=codec.run('mixUnrank',[words,rank]).value;assert.equal(r.tag,'some');
   // Rank round trip only. Crossed and suffix outputs are not decoded as mnemonics.
   assert.deepEqual(codec.run('mixRank',[words,r.value]).value,{tag:'some',value:rank});
   assert.deepEqual(codec.run('unmapRank',[size,rank]).value,{tag:'some',value:x});
   return r.value;
  }
  const ref=at(base,b),co=at(base,c),go=at(candidate,b),both=at(candidate,c);
  if(layout==='prefix')for(const [codec,text] of [[base,ref],[candidate,both]]){
   assert.deepEqual(codec.run('encode',[payload]).value,{tag:'some',value:text});
   assert.deepEqual(codec.run('decode',[text]).value,{tag:'some',value:payload});
  }
  result[layout]={checksumOnly:compareEncodings(ref,co),grammarOnly:compareEncodings(ref,go),both:compareEncodings(ref,both),checksumGivenGrammar:compareEncodings(go,both),grammarGivenChecksum:compareEncodings(co,both)};
 }
 return {checksumChanged:b!==c,...result};
}
