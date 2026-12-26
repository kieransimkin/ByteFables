import test from 'node:test';
import assert from 'node:assert/strict';
import { compileGenome,validateCandidate,syntheticFixtures,SIZES } from '../experiments/mnemonic/functional-genome.mjs';
import { makeRadixSeed,founderCatalogue,makeChunkSeed } from '../experiments/mnemonic/functional-founders.mjs';
import { verifyConstruction } from '../experiments/mnemonic/functional-certificate.mjs';
test('full-radix founders recover all sizes at fixed sentence/word counts',()=>{
 for(const mode of ['absurd','diligent','mixed'])for(const blockWords of [4,5]){
  const g=makeRadixSeed({mode,blockWords,placement:blockWords===4?'suffix':'prefix'}),c=compileGenome(g),r=validateCandidate(g,{samples:0});
  assert.equal(r.status,'tested',JSON.stringify(r));
  const radix=c.run('radix',[]).value;assert.ok(radix>1n);
  const widths=[];
  for(const size of SIZES){
   const d=c.run('digitsFor',[BigInt(size)]).value;
   assert.ok(radix**d>=1n<<BigInt(8*(size+4)));
   widths.push(Number(d));
  }
  assert.equal(new Set(widths).size,4);
  for(const x of syntheticFixtures(0)){
   const s=c.run('encode',[x]).value.value,d=widths[SIZES.indexOf(x.length/2)];
   assert.equal(s.split('. ').length,d);
   assert.equal(s.split(' ').length,d*blockWords);
   assert.deepEqual(c.run('decode',[s]).value,{tag:'some',value:x});
  }
 }
});
test('all catalogue founders match known inverse constructions and capacities',()=>{
 for(const row of founderCatalogue()){
  const result=verifyConstruction(row.build());
  assert.equal(result.status,'construction-verified',row.id+': '+JSON.stringify(result));
  assert.equal(result.checksumBits,32);
 }
});
test('block verifier rejects altered story structure even when program matches',()=>{
 const g=makeChunkSeed({blockBytes:3});
 g.resources.stories[0].states[1].edges=[{grammar:'absurd',to:1,maxWords:9}];
 assert.equal(verifyConstruction(g).status,'unproved');
 const r=makeRadixSeed();r.resources.stories[0].states[1].edges=[{grammar:'absurd',to:1,maxWords:4}];
 assert.equal(verifyConstruction(r).status,'unproved');
});
test('radix and fixed-length verifier rejects unrecognised arithmetic changes',()=>{
 const g=makeRadixSeed();g.program.functions.find(f=>f.name==='power').body={op:'nat',value:'1'};
 assert.equal(verifyConstruction(g).status,'unproved');
});
