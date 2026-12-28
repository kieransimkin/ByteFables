import test from 'node:test';
import assert from 'node:assert/strict';
import {klLowerBound,mixtureLowerBound,boundedConfidenceAlternatives} from '../experiments/mnemonic/compact23-recall-bounds-confidence.mjs';
import {runBoundsCalibration,BOUNDS_SCENARIOS} from '../experiments/mnemonic/compact23-recall-bounds-calibration.mjs';

test('bounded confidence inversion handles endpoints and exact Bernoulli all-success KL limit',()=>{
 for(const method of [klLowerBound,mixtureLowerBound]){
  assert.equal(method(Array(48).fill(-1)),-1);
  assert.ok(method(Array(48).fill(1))<1);
  assert.ok(method(Array(48).fill(1))>0.7);
  assert.ok(method(Array(48).fill(0.25),0.01)<=method(Array(48).fill(0.25),0.05));
  assert.throws(()=>method([1.1]));
  assert.throws(()=>method([0],0));
 }
 assert.ok(Math.abs(klLowerBound(Array(48).fill(1))-(2*0.05**(1/48)-1))<1e-12);
 const xs=Array.from({length:96},(_,i)=>i%2?0.1:0.2);
 assert.ok(mixtureLowerBound(xs)>klLowerBound(xs),'low variance should help the fixed-bet mixture');
 const report=boundedConfidenceAlternatives(xs);
 assert.match(report.warning,/Do not select/);
});

test('exact small heterogeneous Bernoulli enumeration controls fixed-sample type-I error',()=>{
 const ps=[0.05,0.1,0.2,0.4,0.5,0.7,0.8,0.95],n=ps.length;
 const mu=2*ps.reduce((a,b)=>a+b,0)/n-1;
 for(const method of [klLowerBound,mixtureLowerBound]){
  let error=0;
  for(let mask=0;mask<2**n;mask++){
   let mass=1;const xs=[];
   for(let i=0;i<n;i++){const bit=(mask>>i)&1;mass*=bit?ps[i]:1-ps[i];xs.push(2*bit-1);}
   if(method(xs)>mu+1e-12)error+=mass;
  }
  assert.ok(error<=0.05+1e-12);
 }
});

test('paired calibration is reproducible, bounds contain full realized outcomes, and complete data collapse the interval',()=>{
 const options={cohortCounts:[3],margins:[0.1],replications:100,seed:7321,
  scenarios:[BOUNDS_SCENARIOS[3],BOUNDS_SCENARIOS.at(-1)]};
 const a=runBoundsCalibration(options);
 assert.deepEqual(a,runBoundsCalibration(options));
 assert.equal(a.results.length,2);
 for(const row of a.results)for(const c of row.conditions){
  assert.equal(c.identificationInterval.realizedTruthContainment.events,100);
  assert.equal(Object.keys(c.methods).length,3);
  assert.ok(c.methods.kl.declaration.monteCarlo95[1]>0);
  if(row.scenario==='complete-data')assert.ok(Math.abs(c.identificationInterval.meanWidth)<1e-12);
 }
 assert.throws(()=>runBoundsCalibration({...options,replications:99}));
});
