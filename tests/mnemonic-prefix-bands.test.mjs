import test from 'node:test';
import assert from 'node:assert/strict';
import { makeBandSeed,makeBandProgram,BAND_VARIANTS } from '../experiments/mnemonic/prefix-bands.mjs';
import { makeSeed } from '../experiments/mnemonic/functional-seeds.mjs';
import { compileGenome,validateCandidate,syntheticFixtures,SIZES } from '../experiments/mnemonic/functional-genome.mjs';
import { verifyConstruction } from '../experiments/mnemonic/functional-certificate.mjs';
import { canonicalJSON } from '../experiments/mnemonic/functional-ir.mjs';
test('prefix-optimal bands meet exact cumulative lower bounds and recover all frame boundaries',()=>{
 const resources=makeSeed({mode:'absurd'}).resources;
 for(const variant of BAND_VARIANTS)for(const checkBytes of [1,4]){
  const g=makeBandSeed(resources,{...variant,checkBytes}),c=compileGenome(g),cert=verifyConstruction(g);
  assert.equal(cert.status,'construction-verified',JSON.stringify(cert));assert.equal(cert.checksumBits,checkBytes*8);
  let sum=0n,prev=0n;
  for(const row of cert.sizes){
   const T=1n<<BigInt((row.size+checkBytes)*8);sum+=T;
   assert.equal(row.maxWords,c.storyBounds('story',sum).maxWords);
   assert.equal(BigInt(row.lower),prev);prev=BigInt(row.upper);
   for(const x of [0n,1n,T/2n,T-2n,T-1n]){
    const rank=c.run('mapRank',[BigInt(row.size),x]).value;
    assert.ok(rank>=BigInt(row.lower)&&rank<BigInt(row.upper));
    assert.deepEqual(c.run('unmapRank',[BigInt(row.size),rank]).value,{tag:'some',value:x});
   }
   assert.deepEqual(c.run('unmapRank',[BigInt(row.size),prev]).value,{tag:'none'});
  }
  const r=validateCandidate(g,{samples:1});
  assert.equal(r.status,'tested',JSON.stringify(r));
  for(const x of syntheticFixtures(0)){
   const out=c.run('encode',[x]).value;assert.deepEqual(c.run('decode',[out.value]).value,{tag:'some',value:x});
  }
 }
});
test('program recognizer rejects arbitrary alterations and adapts to changed resources',()=>{
 const base=makeSeed({mode:'diligent'}),g=makeBandSeed(base.resources);
 const a=verifyConstruction(g);assert.equal(a.status,'construction-verified');
 const altered=JSON.parse(JSON.stringify(g));altered.program.functions.find(f=>f.name==='target').body={op:'nat',value:'1'};
 assert.equal(verifyConstruction(altered).status,'unproved');
 const changed=JSON.parse(JSON.stringify(g));
 const edge=Object.values(changed.resources.sentences[0].graph.nodes).flatMap(n=>n.edges).find(e=>e.words.length>2);
 edge.words.pop();
 assert.equal(canonicalJSON(changed.program),canonicalJSON(makeBandProgram()));
 assert.equal(verifyConstruction(changed).status,'construction-verified');
});
