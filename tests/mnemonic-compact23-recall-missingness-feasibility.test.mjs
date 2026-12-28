import test from 'node:test';
import assert from 'node:assert/strict';
import {requiredLowerEndpoint,sharpLowerForRates,symmetricMissingnessCeiling,feasibilityReport} from '../experiments/mnemonic/compact23-recall-missingness-feasibility.mjs';
import {klLowerBound,mixtureLowerBound} from '../experiments/mnemonic/compact23-recall-bounds-confidence.mjs';
test('thresholds match the actual production bounds on constant cohort endpoints',()=>{
 const cohorts=96,margin=.1,alpha=.05;
 const bounds={
  hoeffding:xs=>Math.max(-1,xs[0]-Math.sqrt(2*Math.log(1/alpha)/cohorts)),
  kl:xs=>klLowerBound(xs,alpha),mixture:xs=>mixtureLowerBound(xs,alpha)
 };
 for(const method of Object.keys(bounds)){
  const t=requiredLowerEndpoint({cohorts,margin,alpha,method});
  assert.ok(t>-1&&t<1);
  assert.ok(bounds[method](Array(cohorts).fill(t-1e-6))<=-margin);
  assert.ok(bounds[method](Array(cohorts).fill(t+1e-6))>-margin);
 }
});
test('heterogeneous cohort endpoints cannot improve the equal-mean mixture bound',()=>{
 const xs=Array.from({length:48},(_,i)=>i%2?.2:-.2);
 assert.ok(mixtureLowerBound(xs)<=mixtureLowerBound(Array(48).fill(0))+1e-12);
});
test('symmetric missingness ceiling is strict and the sharp formula includes asymmetric missingness',()=>{
 const opt={cohorts:96,margin:.1,method:'mixture',observedDifference:0};
 const result=symmetricMissingnessCeiling(opt);
 const m=result.symmetricMissingFractionCeilingExclusive;
 assert.ok(m>0&&m<.1);
 assert.ok(Math.abs(sharpLowerForRates({observed23:.6,observed24:.6,missing23:m,missing24:m})-result.requiredSharpLowerMean)<1e-12);
 assert.ok(Math.abs(sharpLowerForRates({observed23:.7,observed24:.6,missing23:.2,missing24:.1})-(-.08))<1e-12);
 assert.equal(symmetricMissingnessCeiling({...opt,method:'hoeffding'}).symmetricMissingFractionCeilingExclusive,null);
 assert.equal(symmetricMissingnessCeiling({...opt,observedDifference:-1}).possibleAtZeroMissingness,false);
 assert.throws(()=>sharpLowerForRates({observed23:1.1,observed24:.6,missing23:0,missing24:0}));
});
test('feasibility report never selects a design and is deterministic',()=>{
 const a=feasibilityReport();
 assert.deepEqual(a,feasibilityReport());
 assert.equal(a.rows.length,36);
 assert.match(a.warning,/No selected/);
 assert.throws(()=>feasibilityReport({cohortCounts:[0]}));
});
