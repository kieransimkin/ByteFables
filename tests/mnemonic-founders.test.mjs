import test from 'node:test';
import assert from 'node:assert/strict';
import { compileGenome, validateCandidate, syntheticFixtures, SIZES } from '../experiments/mnemonic/functional-genome.mjs';
import { makeFixedSeed, makeChunkSeed, makeCycleSeed, makeImagerySeed, founderCatalogue } from '../experiments/mnemonic/functional-founders.mjs';
test('fixed-length family preserves all bytes and exactly one word count per size',()=>{
 for(const cfg of [{},{mode:'diligent',placement:'prefix',multiplier:17,spread:true},{mode:'alternating',filter:'clear',multiplier:5}]){
  const g=makeFixedSeed(cfg),c=compileGenome(g),r=validateCandidate(g,{samples:1});
  assert.equal(r.status,'tested',JSON.stringify(r));
  const lengths=new Map();
  for(const x of syntheticFixtures(1)){
   const s=c.run('encode',[x]).value.value,words=s.split(' ').length,size=x.length/2;
   if(lengths.has(size))assert.equal(words,lengths.get(size));else lengths.set(size,words);
   assert.equal(c.run('decode',[s]).value.value,x);
  }
  assert.equal(new Set(lengths.values()).size,SIZES.length);
 }
});
test('independent chunked seed family uses complete sentences and rejects noncanonical framing',()=>{
 for(const cfg of [{blockBytes:3},{mode:'mixed',blockBytes:4,placement:'prefix'}]){
  const g=makeChunkSeed(cfg),c=compileGenome(g),r=validateCandidate(g,{samples:1});
  assert.equal(r.status,'tested',JSON.stringify(r));
  for(const size of SIZES){
   const x='00'.repeat(size),s=c.run('encode',[x]).value.value;
   assert.equal(s.split('. ').length,Math.ceil((size+5)/cfg.blockBytes));
   assert.equal(c.run('decode',[s]).value.value,x);
   assert.equal(c.run('decode',[s+' '+s]).value.tag,'none');
  }
 }
});
test('style cycle and image-bearing grammars compile and roundtrip',()=>{
 for(const g of [makeCycleSeed(),makeImagerySeed(),makeImagerySeed({alliterate:true})]){
  const r=validateCandidate(g,{samples:0});assert.equal(r.status,'tested',JSON.stringify(r));
 }
});
test('all catalogue founders qualify against mandatory fixed boundary fixtures',()=>{
 const rows=founderCatalogue();assert.ok(rows.length>=25);assert.equal(new Set(rows.map(r=>r.id)).size,rows.length);
 for(const row of rows){
  const report=validateCandidate(row.build(),{samples:0});
  assert.equal(report.status,'tested',row.id+': '+JSON.stringify(report));
 }
});
