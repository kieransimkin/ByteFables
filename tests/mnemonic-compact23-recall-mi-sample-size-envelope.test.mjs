import test from 'node:test';
import assert from 'node:assert/strict';
import {DEFAULT_SCENARIOS} from '../experiments/mnemonic/compact23-recall-tipping-calibration.mjs';
import {runTippingSampleSizeEnvelope,monteCarloWilsonInterval,precisionStreamSeeds} from '../experiments/mnemonic/compact23-recall-mi-sample-size-envelope.mjs';

test('all-assigned MI envelope calibrates boundary and interior conditions across MAR and MNAR',()=>{
 const report=runTippingSampleSizeEnvelope({
  cohortCounts:[3],margins:[0.10],scenarios:[DEFAULT_SCENARIOS[0],DEFAULT_SCENARIOS[3]],
  replications:100,imputations:20,seed:99173
 });
 const again=runTippingSampleSizeEnvelope({
  cohortCounts:[3],margins:[0.10],scenarios:[DEFAULT_SCENARIOS[0],DEFAULT_SCENARIOS[3]],
  replications:100,imputations:20,seed:99173
 });
 assert.deepEqual(report,again);
 assert.equal(report.schema,'BFL-compact23-recall-mi-sample-size-envelope/2');
 assert.equal(report.estimand.name,'all-assigned pattern-mixture multiple-imputation sensitivity estimand');
 assert.deepEqual(report.settings.plannedParticipants,[24]);
 const margin=report.results[0].results[0];
 assert.equal(margin.margin,0.10);
 assert.equal(margin.interiorAlternative,-0.05);
 assert.equal(margin.results.length,2);
 for(const result of margin.results){
  assert.equal(result.boundary.kind,'boundary');
  assert.equal(result.interior.kind,'interior');
  assert.equal(result.boundary.zeroShift.replications,100);
  assert.ok(result.boundary.zeroShift.falseNonInferiorityRate>=0);
  assert.ok(result.boundary.zeroShift.falseNonInferiorityRate<=1);
  assert.ok(result.interior.zeroShift.power>=0);
  assert.ok(result.interior.zeroShift.power<=1);
  assert.ok(result.interior.zeroShift.nonInferiorityDeclarationMonteCarloSE>=0);
 }
 assert.equal(margin.results[0].scenario.mechanism,'MAR');
 assert.equal(margin.results[0].boundary.oracleShift,null);
 assert.equal(margin.results[1].scenario.mechanism,'MNAR');
 assert.ok(margin.results[1].boundary.oracleShift);
 assert.ok(margin.results[1].interior.oracleShift);
 assert.match(margin.results[1].boundary.oracleShift.role,/simulator-only oracle/);
});

test('all-assigned MI envelope rejects invalid grids and simulation settings',()=>{
 assert.throws(()=>runTippingSampleSizeEnvelope({cohortCounts:[48,24]}));
 assert.throws(()=>runTippingSampleSizeEnvelope({margins:[0.1,0.05]}));
 assert.throws(()=>runTippingSampleSizeEnvelope({replications:99}));
 assert.throws(()=>runTippingSampleSizeEnvelope({imputations:19}));
});

test('Wilson intervals retain uncertainty at zero and one',()=>{
 const zero=monteCarloWilsonInterval(0,100),one=monteCarloWilsonInterval(1,100);
 assert.equal(zero[0],0);assert.equal(one[1],1);
 assert.ok(Math.abs(zero[1]-0.0369934982)<1e-9);
 assert.ok(Math.abs(one[0]-(1-zero[1]))<1e-12);
 const middle=monteCarloWilsonInterval(0.05,100);
 assert.ok(Math.abs(middle[0]-0.0215436792)<1e-9);
 assert.ok(Math.abs(middle[1]-0.1117504692)<1e-9);
 assert.throws(()=>monteCarloWilsonInterval(0,0));
});
test('precision seeds are nonzero and distinct across the six matrix jobs',()=>{
 const seen=new Set();
 for(const seed of [20261231,20461231,20661231,20861231,21061231,21261231]){
  for(let cell=0;cell<10;cell++)for(let rep=0;rep<1000;rep++){
   const pair=precisionStreamSeeds({seed,cell,rep});
   for(const x of Object.values(pair)){
    assert.ok(x>0&&x<=0xffffffff);
    assert.ok(!seen.has(x));seen.add(x);
   }
  }
 }
 assert.equal(seen.size,120000);
 assert.deepEqual(precisionStreamSeeds({seed:0,cell:0,rep:0}),precisionStreamSeeds({seed:0,cell:0,rep:0}));
 assert.throws(()=>precisionStreamSeeds({seed:0,cell:0,rep:10000}));
});
test('reject unsupported margins and unknown seed strategies',()=>{
 assert.throws(()=>runTippingSampleSizeEnvelope({margins:[0.31]}));
 assert.throws(()=>runTippingSampleSizeEnvelope({seedStrategy:'unknown'}));
});
