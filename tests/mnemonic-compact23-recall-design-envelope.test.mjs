import test from 'node:test';
import assert from 'node:assert/strict';
import {simulateExpandedScenario} from '../experiments/mnemonic/compact23-recall-expanded.mjs';
import {runDesignEnvelope} from '../experiments/mnemonic/compact23-recall-design-envelope.mjs';

test('codec-specific failure-dependent missingness is deterministic and separately recorded',()=>{
 const options={itemCount:8,itemsPerParticipant:8,baseRate:0.6,trueDifference:-0.1,
  margins:[0.1],cohortCounts:[8],replications:120,seed:8128,attrition:0.1,itemMissingProbability:0.02,
  incorrectResponseMissingIncrementByCodec:{compact23:0.35,control24:0.10}};
 const a=simulateExpandedScenario(options),b=simulateExpandedScenario(options);
 assert.deepEqual(a,b);
 assert.deepEqual(a.assumptions.incorrectResponseMissingIncrementByCodec,
  {compact23:0.35,control24:0.10});
 assert.equal(a.assumptions.incorrectResponseMissingIncrement,0);
});

test('design envelope separates boundary calibration, interior power and no-loss power',()=>{
 const options={designs:[{name:'short',itemCount:4,itemsPerParticipant:4}],
  scenarios:[
   {name:'MCAR',itemMissingProbability:0.02,incorrectResponseMissingIncrement:0,
    incorrectResponseMissingIncrementByCodec:null,compact23MissingIncrement:0,
    interpretation:'random missingness'},
   {name:'differential MNAR',itemMissingProbability:0.02,incorrectResponseMissingIncrement:0,
    incorrectResponseMissingIncrementByCodec:{compact23:0.35,control24:0.10},
    compact23MissingIncrement:0,interpretation:'differential outcome-dependent missingness'}
  ],margins:[0.05,0.10],cohortCounts:[4,8],alternativeDifference:-0.05,
  replications:100,seed:991};
 const a=runDesignEnvelope(options),b=runDesignEnvelope(options);
 assert.deepEqual(a,b);
 assert.equal(a.schema,'BFL-compact23-recall-design-envelope/1');
 assert.equal(a.scenarios.length,2);
 assert.equal(a.scenarios[0].marginResults.length,2);
 const atBoundary=a.scenarios[0].marginResults.find(x=>x.margin===0.05);
 assert.equal(atBoundary.alternativePosition,'boundary');
 assert.equal(atBoundary.primaryMinimumCohortsMeetingEstimatedTypeIAndPower,null);
 const interior=a.scenarios[0].marginResults.find(x=>x.margin===0.10);
 assert.equal(interior.alternativePosition,'interior');
 for(const margin of a.scenarios[0].marginResults){
  for(const cell of margin.cells){
   assert.equal(cell.plannedParticipants,cell.cohorts*8);
   assert.ok(cell.primary.boundaryFalseNonInferiority.rate.rate>=0);
   assert.ok(cell.primary.boundaryFalseNonInferiority.rate.rate<=1);
   assert.ok(cell.primary.interiorPower.rate.monteCarloSE>=0);
   assert.ok(cell.completeCase.interiorPower.rate.rate>=0);
   assert.ok(cell.worstCase.interiorPower.rate.rate>=0);
  }
 }
 assert.equal(a.estimand.primaryMethod,'available-item participant pairs');
 assert.equal(a.estimand.warning.includes('not an approved'),true);
});

test('design envelope rejects unsorted or invalid margin grids and inadequate replications',()=>{
 assert.throws(()=>runDesignEnvelope({margins:[0.1,0.05],replications:100}));
 assert.throws(()=>runDesignEnvelope({margins:[0],replications:100}));
 assert.throws(()=>runDesignEnvelope({replications:99}));
});
