import test from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {storyCounts,storyAccepted,graphFor,transferFixtures,candidate,VARIANTS} from '../experiments/mnemonic/glimmerfable-reviewed-clauses.mjs';
import {compileCountedGrammar} from '../experiments/mnemonic/counted-grammar.mjs';

test('exact capacity counts include every segmentation with BigInt arithmetic',()=>{
 const counts=storyCounts([{words:3,capacity:2n},{words:4,capacity:3n}],8);
 assert.deepEqual(counts,[1n,0n,0n,2n,3n,0n,4n,12n,9n]);
 assert.throws(()=>storyCounts([{words:2,capacity:2n}],8));
 assert.throws(()=>storyCounts([{words:3,capacity:1}],8));
 assert.throws(()=>storyCounts([{words:3,capacity:2n},{words:3,capacity:3n}],8));
});
test('only complete canonical paths in the supplied clause language are admitted',()=>{
 const rows=compileCountedGrammar('test',{start:'root',nodes:{
  root:{accept:false,edges:[{words:['bats','snails'],to:'verb'}]},
  verb:{accept:false,edges:[{words:['chased'],to:'object'}]},
  object:{accept:false,edges:[{words:['balloons'],to:'end'}]},end:{accept:true,edges:[]}
 }}).rows;
 assert.equal(storyAccepted('Bats chased balloons. Snails chased balloons.',rows),true);
 for(const bad of ['Bats chased.','Bats balloons chased.','Snails chased cats.','Bats chased balloons','bats chased balloons.','Bats chased balloons. Snails chased.'])
  assert.equal(storyAccepted(bad,rows),false,bad);
});
test('mixed language is exact union, not sum of possibly overlapping paths',()=>{
 const a=compileCountedGrammar('absurd',graphFor('absurd-triples')).rows[0];
 const d=compileCountedGrammar('diligent',graphFor('diligent-triples')).rows[0];
 const u=compileCountedGrammar('union',graphFor('mixed-triples')).rows[0];
 assert.equal(u.words,3);assert.ok(u.capacity>=a.capacity&&u.capacity>=d.capacity);
 assert.ok(u.capacity<=a.capacity+d.capacity);
 for(const r of [a,d])for(const index of [0n,r.capacity-1n]){
  assert.notEqual(u.rankWords(r.unrankWords(index)),null);
 }
});
test('public fixtures fixed, domain separated and both widths represented',()=>{
 const rows=transferFixtures();assert.equal(rows.length,16);
 assert.equal(new Set(rows.map(r=>r.payload)).size,16);
 assert.deepEqual(rows,transferFixtures());
 for(const r of rows){assert.equal(r.payload.length,r.bytes*2);assert.ok(r.index>=0&&r.index<8);}
 assert.equal(VARIANTS.length,6);assert.throws(()=>graphFor('unknown'));
});
test('actual reviewed absurd candidate retains 32-bit check and distinct exact schedules',()=>{
 const {c,rows,certificate,capacity}=candidate('absurd-triples');
 assert.equal(certificate.status,'construction-verified');
 assert.equal(certificate.checksumBits,32);
 assert.equal(new Set(Object.values(capacity).map(x=>x.words)).size,4);
 for(const f of [transferFixtures()[0],transferFixtures()[8]]){
  const out=c.run('encode',[f.payload]).value;
  assert.equal(out.tag,'some');assert.ok(storyAccepted(out.value,rows));
  assert.equal(out.value.split(' ').length,capacity[f.bytes].words);
  assert.deepEqual(c.run('decode',[out.value]).value,{tag:'some',value:f.payload});
 }
});
