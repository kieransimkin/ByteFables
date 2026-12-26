import test from 'node:test';
import assert from 'node:assert/strict';
import { PHONETIC_PACK_IDS, auditManifest, sourceVocabulary, pronunciationGraph } from '../experiments/mnemonic/phonetic.mjs';
import { encodeSyntheticMnemonic, decodeSyntheticMnemonic, getPack, plan, encodeRank, decodeRank, SIZES } from '../experiments/mnemonic/candidate.mjs';
test('frozen CMUdict evidence and projections',()=>{
 const m=auditManifest();
 assert.equal(sourceVocabulary().length,904);
 assert.equal(m.missing.length,36);assert.equal(m.nearExcluded.length,115);assert.equal(m.shortExcluded.length,321);
 assert.equal(m.exactHomophoneGroups.length,0);
 for(const mode of ['clear','two-syllable'])for(const style of ['absurd','diligent']){
  const g=pronunciationGraph(style,mode);
  const excluded=new Set(mode==='clear'?[...m.missing,...m.nearExcluded]:m.shortExcluded);
  assert.ok(Object.values(g.nodes).every(n=>n.edges.every(e=>e.words.every(w=>!excluded.has(w)))));
 }
 m.missing.push('mutation');assert.equal(auditManifest().missing.length,36);
});
test('all pronunciation projections roundtrip boundaries and full byte frames',()=>{
 for(const id of PHONETIC_PACK_IDS)for(const size of SIZES){
  const p=plan(getPack(id),size*8+32);
  for(const x of [0n,1n,p.target/2n,p.target-1n])assert.equal(decodeRank(p,encodeRank(p,x)),x);
  const bytes=Uint8Array.from({length:size},(_,i)=>i%256);
  const text=encodeSyntheticMnemonic(bytes,id);
  assert.deepEqual(decodeSyntheticMnemonic(text),bytes);
  const m=auditManifest(),reject=new Set(id.includes('two-syllable')?m.shortExcluded:[...m.missing,...m.nearExcluded]);
  assert.ok(text.split('\n')[1].toLowerCase().replaceAll('.','').split(' ').every(w=>!reject.has(w)));
 }
});
