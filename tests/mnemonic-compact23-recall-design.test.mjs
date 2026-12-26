import test from 'node:test';
import assert from 'node:assert/strict';
import {studentTCdf,studentTQuantile,simulateScenario,runSensitivity} from '../experiments/mnemonic/compact23-recall-design.mjs';

test('Student t quantiles and CDF agree with standard reference values',()=>{
 assert.ok(Math.abs(studentTQuantile(0.95,3)-2.3533634348)<1e-8);
 assert.ok(Math.abs(studentTQuantile(0.95,10)-1.8124611228)<1e-8);
 assert.ok(Math.abs(studentTCdf(2.3533634348,3)-0.95)<1e-8);
 assert.equal(studentTCdf(0,12),0.5);
});

test('scenario simulation is deterministic and emits cluster-level planning outputs',()=>{
 const options={baseRate:0.6,trueDifference:-0.05,margins:[0.05,0.10],cohortCounts:[4,8],replications:150,seed:12345};
 const a=simulateScenario(options),b=simulateScenario(options);
 assert.deepEqual(a,b);
 assert.equal(a.results.length,2);
 assert.equal(a.results[0].plannedParticipants,32);
 assert.equal(a.results[0].distinctSyntheticStories,16);
 assert.equal(a.results[0].plannedStoryExposures,128);
 assert.equal(a.assumptions.itemTreatmentSd,0.04);
 assert.equal(a.results[1].plannedParticipants,64);
 for(const row of a.results){
  assert.equal(row.margins.length,2);
  for(const m of row.margins){
   assert.ok(m.power>=0&&m.power<=1);
   assert.ok(m.monteCarloSE>=0&&m.monteCarloSE<=0.5);
  }
  assert.ok(row.meanCompletePairs>=0&&row.meanCompletePairs<=row.plannedParticipants);
 }
});

test('sensitivity grid covers baseline rates and plausible true differences',()=>{
 const r=runSensitivity({replications:100,cohortCounts:[4],baseRates:[0.4,0.8],trueDifferences:[-0.1,0],margins:[0.1],seed:7});
 assert.equal(r.schema,'BFL-compact23-recall-design-sensitivity/1');
 assert.equal(r.scenarios.length,4);
 assert.deepEqual(r.scenarios.map(x=>[x.baseRate,x.trueDifference]),[[0.4,-0.1],[0.4,0],[0.8,-0.1],[0.8,0]]);
});

test('invalid cohort counts, margins and replication counts are rejected',()=>{
 assert.throws(()=>simulateScenario({cohortCounts:[2]}));
 assert.throws(()=>simulateScenario({margins:[0]}));
 assert.throws(()=>simulateScenario({replications:10}));
});
