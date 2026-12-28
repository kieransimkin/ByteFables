import test from 'node:test';
import assert from 'node:assert/strict';
import {balancedIncompleteAssignments} from '../experiments/mnemonic/compact23-recall-expanded.mjs';
import {analyzeRecallTippingPoint,analyzeRecallAllAssignedBounds,auditRecallMissingness,analyzeRecallRecoveryEndpoints} from '../experiments/mnemonic/compact23-recall-tipping.mjs';

function fixture(){
 const cohorts=8,slots=[],participants=[],observations=[];
 for(let cohort=0;cohort<cohorts;cohort++){
  const forms=balancedIncompleteAssignments(cohort,{itemCount:4,itemsPerParticipant:4});
  for(let index=0;index<forms.length;index++){
   const form=forms[index],slot={slot:form.slot,cohort,items:form.items.map(x=>({
    id:form.slot+'-item-'+(x.position+1),position:x.position+1,codec:x.codec,payload:'synthetic-only',text:'synthetic-only'
   }))};
   slots.push(slot);
   if(index===0)continue; // Entirely unsubmitted: all assigned outcomes are missing.
   const eligible=index!==1;
   participants.push({slot:form.slot,eligible,complete:false});
   for(const item of slot.items){
    const missing=eligible&&item.position===1;
    const blank=eligible&&index===2&&item.position===2;
    observations.push({slot:form.slot,cohort,itemId:item.id,codec:item.codec,position:item.position,eligible,
     responseStatus:missing?'missing':blank?'blank-attempt':'attempted',
     result:missing?null:{exactWords:!blank}});
   }
  }
 }
 return {
  key:{schema:'BFL-compact23-recall-key/1',sourceRun:51981473040,ids:{compact23:'fixture',control24:'fixture'},cohorts,slots},
  summary:{schema:'BFL-compact23-recall-summary/1',sourceRun:51981473040,ids:{compact23:'fixture',control24:'fixture'},
   plannedSlots:slots.length,submittedSlots:participants.length,missingSlots:slots.length-participants.length,
   participants,observations}
 };
}

test('pattern-mixture tipping-point analysis is deterministic and includes all planned participants',()=>{
 const {key,summary}=fixture();
 const options={margin:0.1,imputations:40,seed:20261230,commonShifts:[-0.2,0],
  differentialShifts:[-1,-0.75,-0.5,-0.25,0,0.25,0.5,0.75,1]};
 const a=analyzeRecallTippingPoint(key,summary,options);
 const b=analyzeRecallTippingPoint(key,summary,options);
 assert.deepEqual(a,b);
 assert.equal(a.schema,'BFL-compact23-recall-tipping-point/1');
 assert.equal(a.population.plannedCohorts,8);
 assert.equal(a.population.plannedParticipants,64);
 assert.equal(a.population.submittedParticipants,56);
 assert.equal(a.population.eligibleParticipants,48);
 assert.equal(a.population.ineligibleParticipants,8);
 assert.equal(a.population.unsubmittedParticipants,8);
 assert.equal(a.sensitivityGrid.length,18);
 assert.equal(a.marReference.commonMissingShift,0);
 assert.equal(a.marReference.differentialMissingShift,0);
 assert.ok(a.outcomes.compact23.observed>0&&a.outcomes.control24.observed>0);
 assert.ok(a.outcomes.compact23.missing>0&&a.outcomes.control24.missing>0);
 assert.equal(a.tippingPoints.length,2);
 assert.ok(a.tippingPoints.every(x=>x.status==='crosses_within_grid'||x.status==='not_tipped_within_tested_range'||x.status==='not_established_at_reference'));
});

test('blank submitted responses are observed failures; ineligible and unsubmitted responses are missing',()=>{
 const {key,summary}=fixture();
 const result=analyzeRecallTippingPoint(key,summary,{imputations:20,commonShifts:[0],differentialShifts:[-0.5,0,0.5]});
 const totalAssigned=64*4;
 assert.equal(result.outcomes.compact23.assigned+result.outcomes.control24.assigned,totalAssigned);
 assert.ok(result.outcomes.compact23.observed+result.outcomes.control24.observed>0);
 assert.ok(result.outcomes.compact23.successes+result.outcomes.control24.successes<
  result.outcomes.compact23.observed+result.outcomes.control24.observed);
 assert.equal(result.population.ineligibleParticipants,8);
 assert.equal(result.population.unsubmittedParticipants,8);
});

test('invalid duplicate observations and unbalanced participant assignments are rejected',()=>{
 const a=fixture();
 a.summary.observations.push({...a.summary.observations[0]});
 assert.throws(()=>analyzeRecallTippingPoint(a.key,a.summary,{imputations:20}));
 const b=fixture();
 b.key.slots[0].items[0].codec='control24';
 assert.throws(()=>analyzeRecallTippingPoint(b.key,b.summary,{imputations:20}));
});

test('tipping-point grid requires zero reference and at least one adverse differential shift',()=>{
 const {key,summary}=fixture();
 assert.throws(()=>analyzeRecallTippingPoint(key,summary,{imputations:20,differentialShifts:[0,0.2]}));
 assert.throws(()=>analyzeRecallTippingPoint(key,summary,{imputations:20,commonShifts:[-0.1],differentialShifts:[-0.2,0]}));
});

test('all-assigned bounds contain every feasible completion and handle no observed responses',()=>{
 const {key,summary}=fixture();
 const result=analyzeRecallAllAssignedBounds(key,summary);
 const totals=result.observedCounts;
 const expectedLower=totals.compact23.successes/totals.compact23.assigned-
  (totals.control24.successes+totals.control24.missing)/totals.control24.assigned;
 const expectedUpper=(totals.compact23.successes+totals.compact23.missing)/totals.compact23.assigned-
  totals.control24.successes/totals.control24.assigned;
 assert.ok(Math.abs(result.identificationInterval.lower-expectedLower)<1e-12);
 assert.ok(Math.abs(result.identificationInterval.upper-expectedUpper)<1e-12);
 assert.ok(Math.abs(result.identificationInterval.width-
  totals.compact23.missing/totals.compact23.assigned-totals.control24.missing/totals.control24.assigned)<1e-12);
 assert.ok(result.confidence.lowerConfidenceBound<=result.identificationInterval.lower);
 const absent={...summary,submittedSlots:0,missingSlots:key.slots.length,participants:[],observations:[]};
 const noData=analyzeRecallAllAssignedBounds(key,absent);
 assert.deepEqual(noData.identificationInterval,{lower:-1,upper:1,width:2});
 assert.equal(noData.confidence.lowerConfidenceBound,-1);
 assert.equal(noData.confidence.nonInferiority,false);
 assert.throws(()=>analyzeRecallTippingPoint(key,absent,{imputations:20}));
});

test('complete data collapse identification bounds and respect the independent-cohort confidence penalty',()=>{
 const {key,summary}=fixture();
 summary.participants=key.slots.map(s=>({slot:s.slot,eligible:true,complete:true}));
 summary.submittedSlots=key.slots.length;
 summary.missingSlots=0;
 summary.observations=key.slots.flatMap(s=>s.items.map(i=>({slot:s.slot,cohort:s.cohort,
  itemId:i.id,codec:i.codec,position:i.position,eligible:true,responseStatus:'attempted',
  result:{exactWords:i.codec==='compact23'}})));
 const r=analyzeRecallAllAssignedBounds(key,summary,{margin:0.1,alpha:0.05});
 assert.deepEqual(r.identificationInterval,{lower:1,upper:1,width:0});
 assert.ok(Math.abs(r.confidence.lowerConfidenceBound-(1-Math.sqrt(2*Math.log(20)/8)))<1e-12);
 assert.equal(r.confidence.nonInferiority,true);
 assert.throws(()=>analyzeRecallAllAssignedBounds(key,summary,{alpha:0}));
 summary.observations.push({...summary.observations[0]});
 assert.throws(()=>analyzeRecallAllAssignedBounds(key,summary));
});

test('missingness audit partitions assigned outcomes and reconciles sharp interval width',()=>{
 const {key,summary}=fixture();
 const audit=auditRecallMissingness(key,summary);
 const bounds=analyzeRecallAllAssignedBounds(key,summary);
 assert.equal(audit.participantFlow.planned,64);
 assert.equal(audit.participantFlow.submitted,56);
 assert.equal(audit.participantFlow.unsubmitted,8);
 assert.equal(audit.participantFlow.ineligible,8);
 assert.equal(audit.participantFlow.eligible,48);
 assert.equal(audit.participantFlow.pairedAvailableEligible,48);
 assert.equal(audit.participantFlow.completeEligible,0);
 assert.equal(audit.ineligibilityReasons.unspecified,8);
 for(const c of ['compact23','control24']){
  const x=audit.byCodec[c];
  assert.equal(x.assigned,x.observed+x.missing);
  assert.equal(x.missing,x.unsubmitted+x.ineligible+x.skipped);
  assert.equal(x.unsubmitted,16);
  assert.equal(x.ineligible,16);
  assert.equal(x.missing,bounds.observedCounts[c].missing);
  for(const k of ['assigned','observed','blankAttempts','unsubmitted','ineligible','skipped','missing'])
   assert.equal(audit.byPosition.reduce((n,r)=>n+r.byCodec[c][k],0),x[k]);
 }
 assert.equal(audit.byCodec.compact23.blankAttempts+audit.byCodec.control24.blankAttempts,8);
 assert.ok(Math.abs(audit.identificationWidth.width-bounds.identificationInterval.width)<1e-12);
 assert.ok(Math.abs(Object.values(audit.identificationWidth.byReason).reduce((a,b)=>a+b,0)-audit.identificationWidth.width)<1e-12);
 const serialized=JSON.stringify(audit);
 for(const slot of key.slots)assert.ok(!serialized.includes(JSON.stringify(slot.slot)));
 assert.ok(!serialized.includes('synthetic-only'));
});

test('missingness audit is outcome blind, classifies documented reasons and handles entirely missing data',()=>{
 const {key,summary}=fixture();
 const ineligible=summary.participants.filter(p=>!p.eligible);
 for(let i=0;i<ineligible.length;i++){
  ineligible[i].delayHours=i<2?21:i<4?27:i<6?24:21;
  ineligible[i].followedProtocol=i<4;
 }
 const a=auditRecallMissingness(key,summary);
 assert.deepEqual(a.ineligibilityReasons,{early:2,late:2,nonadherence:2,multiple:2,unspecified:0});
 for(const row of summary.observations)if(row.responseStatus==='attempted')row.result.exactWords=!row.result.exactWords;
 assert.deepEqual(a,auditRecallMissingness(key,summary));
 const empty={...summary,submittedSlots:0,missingSlots:key.slots.length,participants:[],observations:[]};
 const b=auditRecallMissingness(key,empty);
 assert.equal(b.participantFlow.unsubmitted,64);
 assert.ok(Math.abs(b.identificationWidth.width-2)<1e-12);
 assert.equal(b.byCodec.compact23.missingFraction,1);
 assert.equal(b.byCodec.control24.missingFraction,1);
 assert.equal(b.differentialMissingFraction,0);
 summary.observations.push({...summary.observations[0]});
 assert.throws(()=>auditRecallMissingness(key,summary));
});

function recoveryFixture(){
 const {key,summary}=fixture();
 for(const r of summary.observations)if(r.result!==null)
  Object.assign(r.result,{strictRecovery:false,wordOnlyRecovery:false,wrongPayloadAccepted:false});
 const candidates=summary.observations.filter(r=>r.eligible&&r.responseStatus==='attempted'&&r.codec==='compact23');
 Object.assign(candidates[0].result,{strictRecovery:true,wordOnlyRecovery:true});
 Object.assign(candidates[1].result,{strictRecovery:true,wrongPayloadAccepted:true});
 Object.assign(candidates[2].result,{wordOnlyRecovery:true});
 candidates[2].result.exactWords=false;
 return {key,summary};
}
test('recovery endpoints distinguish exact words, recovery routes and wrong acceptance',()=>{
 const {key,summary}=recoveryFixture();
 const r=analyzeRecallRecoveryEndpoints(key,summary);
 const j=r.eligibleObservedJointOutcomes.compact23;
 assert.equal(j.bothRecover,1);
 assert.equal(j.strictOnly,1);
 assert.equal(j.normalizedOnly,1);
 assert.equal(j.nonExactWordsAnyRecovery,1);
 assert.equal(j.wrongPayloadAccepted,1);
 assert.equal(j.wrongPayloadAndAnyCorrectRecovery,1);
 assert.ok(j.exactWordsNeitherRecover>0);
 assert.equal(r.endpoints.strictRecovery.byCodec.compact23.successes,2);
 assert.equal(r.endpoints.wordOnlyRecovery.byCodec.compact23.successes,2);
 assert.equal(r.endpoints.wrongPayloadAccepted.byCodec.compact23.successes,1);
 const original=analyzeRecallAllAssignedBounds(key,summary).identificationInterval;
 for(const k of ['lower','upper','width'])assert.ok(Math.abs(r.endpoints.exactWords.allAssignedContrast.identificationInterval[k]-original[k])<1e-12);
 for(const endpoint of Object.values(r.endpoints)){
  const {identificationInterval:i,populationConfidenceInterval:c}=endpoint.allAssignedContrast;
  assert.ok(c.lower<=i.lower+1e-12&&c.upper>=i.upper-1e-12);
  assert.ok(!('nonInferiority' in endpoint));
 }
 assert.ok(!JSON.stringify(r).includes('synthetic-only'));
});
test('recovery report fails closed for absent endpoint scores or blank recovery and allows empty data',()=>{
 const {key,summary}=recoveryFixture();
 const missing={...summary,submittedSlots:0,missingSlots:key.slots.length,participants:[],observations:[]};
 const r=analyzeRecallRecoveryEndpoints(key,missing);
 for(const endpoint of Object.values(r.endpoints)){
  assert.equal(endpoint.eligibleAvailablePairs.meanDifference,null);
  assert.deepEqual(endpoint.allAssignedContrast.identificationInterval,{lower:-1,upper:1,width:2});
  assert.equal(endpoint.byCodec.compact23.observedRate,null);
 }
 const blank=summary.observations.find(r=>r.responseStatus==='blank-attempt');
 blank.result.strictRecovery=true;
 assert.throws(()=>analyzeRecallRecoveryEndpoints(key,summary),/Blank response/);
 blank.result.strictRecovery=false;
 delete blank.result.wordOnlyRecovery;
 assert.throws(()=>analyzeRecallRecoveryEndpoints(key,summary),/invalid scored binary endpoint/);
});

test('versioned payload-unique scores remain distinct from legacy recovery endpoints',()=>{
 const {key,summary}=recoveryFixture();
 summary.decoderRoutes='legacy-and-payload-unique-v1';
 for(const row of summary.observations)if(row.result){
  const r=row.result;
  Object.assign(r,{payloadUniqueRecovery:r.wordOnlyRecovery,payloadUniqueWrongAccepted:false,
   payloadUniqueStatus:r.wordOnlyRecovery?'unique-payload':'no-valid-payload'});
 }
 const row=summary.observations.find(r=>r.eligible&&r.codec==='compact23'&&r.responseStatus==='attempted'&&!r.result.wordOnlyRecovery);
 Object.assign(row.result,{payloadUniqueRecovery:true,payloadUniqueStatus:'unique-payload'});
 const report=analyzeRecallRecoveryEndpoints(key,summary);
 assert.equal(report.payloadUniqueRouteComparison.compact23.additionalCorrect,1);
 assert.equal(report.payloadUniqueRouteComparison.control24.additionalCorrect,0);
 assert.equal(report.endpoints.payloadUniqueRecovery.byCodec.compact23.successes,
  report.endpoints.wordOnlyRecovery.byCodec.compact23.successes+1);
 assert.equal(report.endpoints.payloadUniqueWrongAccepted.byCodec.compact23.successes,0);
 const version=summary.decoderRoutes;delete summary.decoderRoutes;
 assert.throws(()=>analyzeRecallRecoveryEndpoints(key,summary),/declared route/);
 summary.decoderRoutes=version;
 row.result.payloadUniqueStatus='budget';
 assert.throws(()=>analyzeRecallRecoveryEndpoints(key,summary),/status and scores/);
});
