import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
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

test('committed sensitivity result ledgers are typed, reproducible and explicitly synthetic',()=>{
 const full=JSON.parse(readFileSync(new URL('../docs/research-paper/compact23-recall-design-sensitivity-v1.json',import.meta.url)));
 const extended=JSON.parse(readFileSync(new URL('../docs/research-paper/compact23-recall-design-extended-v1.json',import.meta.url)));
 assert.equal(full.schema,'BFL-compact23-recall-design-sensitivity/1');
 assert.equal(full.replications,3000);assert.equal(full.cohortRows.length,12);
 assert.match(full.sourceArtifactZipSha256,/^[a-f0-9]{64}$/);assert.ok(Number.isInteger(full.sourceArtifactId));
 assert.deepEqual(full.margins,[0.05,0.1,0.15]);
 for(const scenario of full.cohortRows){
  assert.ok([0.4,0.6,0.8].includes(scenario.baseRate));
  assert.ok([-0.15,-0.1,-0.05,0].includes(scenario.trueDifference));
  assert.equal(scenario.rows.length,6);
  for(const row of scenario.rows){
   assert.equal(row.plannedParticipants,row.cohorts*8);
   assert.equal(row.power.length,3);assert.equal(row.monteCarloSE.length,3);
   assert.ok(row.power.every(x=>typeof x==='number'&&x>=0&&x<=1));
   assert.ok(row.monteCarloSE.every(x=>typeof x==='number'&&x>=0&&x<=0.5));
  }
 }
 assert.equal(extended.schema,full.schema);assert.equal(extended.replications,3000);
 assert.match(extended.sourceArtifactZipSha256,/^[a-f0-9]{64}$/);assert.ok(Number.isInteger(extended.sourceArtifactId));
 assert.equal(extended.scenarios.length,2);
 for(const scenario of extended.scenarios)assert.deepEqual(scenario.rows.map(x=>x.cohorts),[32,48,64,96,128]);
 assert.ok(full.warning.includes('Synthetic assumptions only'));
 const noLoss=full.cohortRows.find(x=>x.baseRate===0.6&&x.trueDifference===0).rows.find(x=>x.cohorts===24);
 assert.ok(Math.abs(noLoss.power[1]-0.7913)<0.00001);
 const boundary=full.cohortRows.find(x=>x.baseRate===0.6&&x.trueDifference===-0.1).rows.find(x=>x.cohorts===32);
 assert.ok(Math.abs(boundary.power[1]-0.045)<0.00001);
 const extendedRow=extended.scenarios.find(x=>x.trueDifference===-0.05).rows.find(x=>x.cohorts===96);
 assert.ok(Math.abs(extendedRow.power-0.8243)<0.00001);
});
