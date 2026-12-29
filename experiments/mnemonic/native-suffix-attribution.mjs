// Read-only native suffix attribution. Crossed ranks are not valid mnemonics.
import assert from 'node:assert/strict';
import {compareEncodings} from './encoding-stability.mjs';
export const FACTORS=Object.freeze(['checksumOnly','grammarOnly','both','checksumGivenGrammar','grammarGivenChecksum']);
export function probeNativeSuffix(base,candidate,payload){
 assert.match(payload,/^(?:[a-f0-9]{64}|[a-f0-9]{66})$/);
 const size=BigInt(payload.length/2);
 const checksum=c=>{const tag=c.run('checksum',[payload]).value;assert.match(tag,/^[a-f0-9]{8}$/);return tag;};
 const b=checksum(base),c=checksum(candidate);
 function at(codec,tag){
  const x=BigInt('0x'+payload+tag),words=codec.run('wordsFor',[size]).value;
  const rank=codec.run('mapRank',[size,x]).value;
  const result=codec.run('mixUnrank',[words,rank]).value;assert.equal(result.tag,'some');
  assert.deepEqual(codec.run('mixRank',[words,result.value]).value,{tag:'some',value:rank});
  assert.deepEqual(codec.run('unmapRank',[size,rank]).value,{tag:'some',value:x});
  return result.value;
 }
 const reference=at(base,b),checksumOnly=at(base,c),grammarOnly=at(candidate,b),both=at(candidate,c);
 for(const [codec,text] of [[base,reference],[candidate,both]]){
  assert.deepEqual(codec.run('encode',[payload]).value,{tag:'some',value:text});
  assert.deepEqual(codec.run('decode',[text]).value,{tag:'some',value:payload});
 }
 return {checksumChanged:b!==c,checksumOnly:compareEncodings(reference,checksumOnly),grammarOnly:compareEncodings(reference,grammarOnly),both:compareEncodings(reference,both),checksumGivenGrammar:compareEncodings(grammarOnly,both),grammarGivenChecksum:compareEncodings(checksumOnly,both)};
}
