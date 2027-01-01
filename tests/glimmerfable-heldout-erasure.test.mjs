import test from 'node:test';
import assert from 'node:assert/strict';
import {INDICES,erasurePosition,comparePair,summarize} from '../experiments/mnemonic/glimmerfable-heldout-erasure.mjs';
test('held-out indices and deterministic tail positions balance first and second tokens',()=>{
 assert.deepEqual(INDICES,Array.from({length:32},(_,i)=>32+i));
 for(const size of [32,33])for(const n of [4,5,22,23,24,25,64]){
  const opening=n%2?3:2;
  const positions=INDICES.map(i=>erasurePosition(size,i,n));
  assert.deepEqual(positions,INDICES.map(i=>erasurePosition(size,i,n)));
  assert.ok(positions.every(p=>p>=opening&&p<n));
  assert.equal(positions.filter(p=>(p-opening)%2===0).length,16);
 }
 assert.throws(()=>erasurePosition(32,16,22));assert.throws(()=>erasurePosition(31,32,22));
});
const row=(outcome,count,exact=true)=>({outcome,census:{count,exact},examinedCandidates:exact?count:0,candidateComparisons:0,elapsedMs:1});
test('known position is a subset of unknown-position candidate language',()=>{
 const correct=row('correct-repair',10),ambiguous=row('payload-ambiguous',100),budget=row('budget',100001,false);
 for(const [a,b] of [[correct,correct],[correct,ambiguous],[correct,budget],[ambiguous,ambiguous],[ambiguous,budget],[budget,budget]])comparePair(a,b);
 assert.throws(()=>comparePair(ambiguous,correct));
 assert.throws(()=>comparePair(budget,ambiguous));
 assert.throws(()=>comparePair(correct,row('correct-repair',9)));
});
test('summary preserves censoring, ambiguity and exact denominators',()=>{
 const r=summarize([row('correct-repair',5),row('payload-ambiguous',100),row('budget',100001,false)]);
 assert.deepEqual(r.outcomes,{'correct-repair':1,'payload-ambiguous':1,budget:1});
 assert.equal(r.cases,3);assert.equal(r.censored,1);assert.equal(r.candidateCountMaximumLowerBound,100001);assert.equal(r.examinedCandidates,105);
 assert.throws(()=>summarize([row('wrong-repair',5)]));assert.throws(()=>summarize([]));
});
