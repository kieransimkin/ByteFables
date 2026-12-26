import test from 'node:test';
import assert from 'node:assert/strict';
import {DEFAULT_SCENARIOS} from '../experiments/mnemonic/compact23-recall-tipping-calibration.mjs';
import {runTippingSampleSizeEnvelope} from '../experiments/mnemonic/compact23-recall-mi-sample-size-envelope.mjs';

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
 assert.equal(report.schema,'BFL-compact23-recall-mi-sample-size-envelope/1');
 assert.equal(report.estimand.name,'all-assigned pattern-mixture multiple-imputation sensitivity estimand');
 assert.deepEqual(report.settings.plannedParticipants,[24]);
 const margin=report.results[0].results[0];
 assert.equal(margin.margin,0.10);
 assert.equal(margin.interiorAlternative,-0.05);
 assert.equal(margin.results.length,2);
 for(const result of margin.results){
  assert.equal(result.boundary.zeroShift.kind,'boundary');
  assert.equal(result.interior.zeroShift.kind,'interior');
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
