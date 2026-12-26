import test from 'node:test';
import assert from 'node:assert/strict';
import {generateSyntheticReplication,runTippingCalibration} from '../experiments/mnemonic/compact23-recall-tipping-calibration.mjs';
import {analyzeRecallTippingPoint,analyzeRecallTippingPointCell} from '../experiments/mnemonic/compact23-recall-tipping.mjs';

test('synthetic calibration fixture preserves the 8x8 balanced assignment and all-assigned denominators',()=>{
 const scenario={id:'test-mnar',mechanism:'MNAR',attrition:0.1,ineligible:0.05,itemMissing:0.02,
  failureIncrement:{compact23:0.25,control24:0.1},codecIncrement:{compact23:0,control24:0},lowAbilityAttrition:0};
 const a=generateSyntheticReplication({cohorts:8,seed:1234,trueDifference:-0.1,scenario});
 const b=generateSyntheticReplication({cohorts:8,seed:1234,trueDifference:-0.1,scenario});
 assert.deepEqual(a,b);
 assert.equal(a.key.slots.length,64);
 assert.equal(a.summary.plannedSlots,64);
 assert.equal(a.summary.submittedSlots,a.summary.participants.length);
 assert.equal(a.summary.missingSlots,64-a.summary.submittedSlots);
 for(const slot of a.key.slots){
  assert.equal(slot.items.length,8);
  assert.equal(slot.items.filter(x=>x.codec==='compact23').length,4);
  assert.equal(slot.items.filter(x=>x.codec==='control24').length,4);
 }
 assert.ok(a.oracleShift.commonShift<0);
 assert.ok(Number.isFinite(a.oracleShift.differentialShift));
 assert.ok(a.summary.observations.every(row=>row.result===null||typeof row.result.exactWords==='boolean'));
});

test('single-cell calibration equals the corresponding production sensitivity-grid cell',()=>{
 const scenario={id:'test-mar',mechanism:'MAR',attrition:0.1,ineligible:0.05,itemMissing:0.02,
  failureIncrement:{compact23:0,control24:0},codecIncrement:{compact23:0.08,control24:0},lowAbilityAttrition:0};
 const {key,summary}=generateSyntheticReplication({cohorts:8,seed:5678,trueDifference:-0.05,scenario});
 const options={margin:0.1,alpha:0.05,imputations:20,seed:9876,priorStrength:2};
 const cell=analyzeRecallTippingPointCell(key,summary,{commonShift:0,differentialShift:0},options);
 const grid=analyzeRecallTippingPoint(key,summary,{...options,commonShifts:[0],differentialShifts:[-0.1,0]});
 assert.deepEqual(cell,grid.marReference);
});

test('small calibration run is deterministic and reports Monte Carlo uncertainty',()=>{
 const options={cohorts:8,replications:100,imputations:20,seed:2468};
 const a=runTippingCalibration(options),b=runTippingCalibration(options);
 assert.deepEqual(a,b);
 assert.equal(a.schema,'BFL-compact23-recall-tipping-calibration/1');
 assert.equal(a.scenarios.length,5);
 for(const scenario of a.scenarios){
  assert.ok(scenario.conditions.length>=2);
  for(const condition of scenario.conditions){
   assert.equal(condition.replications,100);
   assert.ok(Number.isFinite(condition.nonInferiorityDeclarationRate));
   assert.ok(Number.isFinite(condition.lowerBoundCoverageOfGeneratingParameter));
   assert.ok(condition.nonInferiorityDeclarationRate>=0&&condition.nonInferiorityDeclarationRate<=1);
  }
 }
});


test('full default-range grid exposes differential MNAR hidden by the zero-shift reference',()=>{
 const scenario={id:'differential-outcome-mnar',mechanism:'MNAR',attrition:0.15,ineligible:0.05,itemMissing:0.02,
  failureIncrement:{compact23:0.35,control24:0.10},codecIncrement:{compact23:0,control24:0},lowAbilityAttrition:0};
 const {key,summary}=generateSyntheticReplication({cohorts:48,seed:26361640,trueDifference:-0.1,scenario});
 const report=analyzeRecallTippingPoint(key,summary,{margin:0.1,alpha:0.05,imputations:20,
  seed:23361640,priorStrength:2,
  commonShifts:[-0.30,-0.20,-0.10,0],
  differentialShifts:[-0.50,-0.40,-0.30,-0.20,-0.10,0,0.10,0.20,0.30,0.40,0.50]});
 assert.equal(report.marReference.nonInferiority,true);
 assert.ok(report.sensitivityDiagnostics.anyNonPositiveShiftCellFails);
 assert.ok(report.sensitivityDiagnostics.nonPositiveShiftCellsNotSupportingNonInferiority>0);
 assert.ok(report.tippingPoints.some(x=>x.status==='crosses_within_grid'));
});
