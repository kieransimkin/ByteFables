import test from 'node:test';
import assert from 'node:assert/strict';
import { compile, getPack, plan, encodeSyntheticMnemonic, decodeSyntheticMnemonic, SIZES, PACK_IDS, encodeRank, decodeRank } from '../experiments/mnemonic/candidate.mjs';
import { PROFILE_PACK_IDS, profileDefinition, profileObjectives } from '../experiments/mnemonic/profiles.mjs';

test('profile identifiers, explicit objectives and immutable source order',()=>{
 for(const id of PROFILE_PACK_IDS){
  assert.ok(PACK_IDS.includes(id));
  assert.ok(Object.isFrozen(profileObjectives(id)));
  const p=profileDefinition(id);
  compile(id,p.roles,p.templates);
  const key=Object.keys(p.roles)[0];const original=p.roles[key][0];
  p.roles[key][0]='mutated';p.templates.pop();
  assert.equal(profileDefinition(id).roles[key][0],original);
  assert.ok(profileDefinition(id).templates.length>p.templates.length);
  for(const size of SIZES){
   const q=plan(getPack(id),size*8+32);
   for(const x of [0n,1n,q.target/2n,q.target-1n])assert.equal(decodeRank(q,encodeRank(q,x)),x);
  }
 }
 assert.throws(()=>profileDefinition('constructor'));
 assert.throws(()=>profileObjectives('toString'));
});
test('same synthetic entropy in all styles, strict profile-bound decoding',()=>{
 const bytes=Uint8Array.from({length:32},(_,i)=>i);
 const outputs=PROFILE_PACK_IDS.map(id=>{
  const text=encodeSyntheticMnemonic(bytes,id);
  assert.ok(text.startsWith('BFM0:'+id+':32\n'));
  assert.deepEqual(decodeSyntheticMnemonic(text),bytes);
  assert.throws(()=>decodeSyntheticMnemonic(text.replace(id,'unknown-en-gb')));
  return text;
 });
 assert.equal(new Set(outputs.map(s=>s.split('\n')[1])).size,outputs.length);
 assert.throws(()=>decodeSyntheticMnemonic(outputs[0].replace('absurd-en-gb','diligent-en-gb')));
});
