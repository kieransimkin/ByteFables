import test from 'node:test';
import assert from 'node:assert/strict';
import { fallingFactorial,rankDistinct,unrankDistinct } from '../experiments/mnemonic/distinct-permutation.mjs';
import { makeDistinctSeed,makeDenseSeed } from '../experiments/mnemonic/functional-founders.mjs';
import { denseAbsurdVocabulary } from '../experiments/mnemonic/dense-absurd.mjs';
import { compileGenome,validateCandidate,syntheticFixtures } from '../experiments/mnemonic/functional-genome.mjs';
import { verifyConstruction } from '../experiments/mnemonic/functional-certificate.mjs';
import { trainDefaultQuality } from '../experiments/mnemonic/quality-fitness.mjs';
import { scoreStory } from '../experiments/mnemonic/quality-model.mjs';
test('partial permutations exhaustively biject 5P3 and preserve lexicographic ordering',()=>{
 const C=5n,k=3,cap=fallingFactorial(C,k);assert.equal(cap,60n);
 const expected=[];
 for(let a=0n;a<C;a++)for(let b=0n;b<C;b++)for(let c=0n;c<C;c++)if(new Set([a,b,c]).size===3)expected.push([a,b,c]);
 for(let r=0n;r<cap;r++){
  const xs=unrankDistinct(C,k,r);assert.deepEqual(xs,expected[Number(r)]);assert.equal(rankDistinct(C,xs),r);
 }
 assert.equal(rankDistinct(C,[1n,1n]),null);
 assert.equal(unrankDistinct(C,k,cap),null);
 assert.equal(fallingFactorial(C,6),0n);
 assert.deepEqual(unrankDistinct(C,0,0n),[]);
 assert.throws(()=>fallingFactorial(1000n,100,{maxBits:10}),RangeError);
});
test('new distinct founders guarantee no repeated sentences in every fixture',()=>{
 for(const cfg of [{},{mode:'diligent',blockWords:5,placement:'prefix'},{mode:'mixed',blockWords:4},{dense:true,blockWords:3}]){
  const g=makeDistinctSeed(cfg),r=validateCandidate(g,{samples:1});
  assert.equal(r.status,'tested',JSON.stringify(r));const c=compileGenome(g);
  for(const x of syntheticFixtures(1)){
   const out=c.run('encode',[x]).value;assert.equal(out.tag,'some');
   const ss=out.value.slice(0,-1).split('. ');assert.equal(new Set(ss).size,ss.length);
   assert.equal(c.run('decode',[out.value]).value.value,x);
   const repeated=[ss[0],ss[0],...ss.slice(2)].join('. ')+'.';
   assert.equal(c.run('decode',[repeated]).value.tag,'none');
  }
 }
});
test('dense author-curated vocabularies are distinct, compile, and preserve bytes',()=>{
 const v=denseAbsurdVocabulary(),all=Object.values(v).flat();assert.equal(new Set(all).size,all.length);
 assert.ok(v.actors.length>=300);assert.ok(v.objects.length>=200);
 for(const triplesOnly of [true,false]){
  const g=makeDenseSeed({triplesOnly}),r=validateCandidate(g,{samples:0});
  assert.equal(r.status,'tested',JSON.stringify(r));assert.equal(verifyConstruction(g).status,'construction-verified');
 }
});
test('repetition and single-word fragments cannot retain raw whole-story quality',()=>{
 const {model}=trainDefaultQuality(),one='Windows yelled wildly.',repeated=Array(103).fill(one).join(' ');
 const a=scoreStory(model,one),b=scoreStory(model,repeated),c=scoreStory(model,'Curious. Jealous. '+one);
 assert.equal(a.storyQualityFactor,1);assert.ok(b.duplicateSentenceFraction>0.98);
 assert.ok(b.cool<a.cool/50);assert.ok(b.rawScores.cool>0);assert.ok(Math.abs(b.rawScores.cool-a.rawScores.cool)<1e-10);
 assert.ok(c.oneWordFraction>0.6);assert.ok(c.storyQualityFactor<0.34);
 const varied=scoreStory(model,'Windows yelled wildly. Lamps smiled. Kettles applauded penguins.');
 assert.equal(varied.duplicateSentenceFraction,0);assert.equal(varied.oneWordFraction,0);
});
