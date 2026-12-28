// Read-only counterfactual rank probe for the existing mixed exact-length program.
// Do not instantiate a modified codec or treat counterfactual text as a valid mnemonic.
import assert from 'node:assert/strict';
import {compareEncodings} from './encoding-stability.mjs';
export function probeRemapping(base,candidate,payload){
 assert.ok(/^(?:[a-f0-9]{64}|[a-f0-9]{66})$/.test(payload),'public fixture width');
 const bytes=BigInt(payload.length/2);
 const checksum=c=>{const value=c.run('checksum',[payload]).value;assert.match(value,/^[a-f0-9]{8}$/);return value;};
 const b=checksum(base),c=checksum(candidate);
 function at(codec,tag){
  const words=codec.run('wordsFor',[bytes]).value;
  const x=BigInt('0x'+tag+payload),rank=codec.run('mapRank',[bytes,x]).value;
  const encoded=codec.run('mixUnrank',[words,rank]).value;assert.equal(encoded.tag,'some');return encoded.value;
 }
 const reference=at(base,b),checksumOnly=at(base,c),grammarOnly=at(candidate,b),both=at(candidate,c);
 for(const [codec,text] of [[base,reference],[candidate,both]]){
  assert.deepEqual(codec.run('encode',[payload]).value,{tag:'some',value:text});
  assert.deepEqual(codec.run('decode',[text]).value,{tag:'some',value:payload});
 }
 // Only metrics leave this function; crossed outputs are never decoded or published.
 return {checksumChanged:b!==c,checksumOnly:compareEncodings(reference,checksumOnly),grammarOnly:compareEncodings(reference,grammarOnly),both:compareEncodings(reference,both),
  checksumGivenGrammar:compareEncodings(grammarOnly,both),grammarGivenChecksum:compareEncodings(checksumOnly,both)};
}
