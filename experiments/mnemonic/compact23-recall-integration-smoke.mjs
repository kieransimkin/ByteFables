// Small real-codec, synthetic-only integration test. No human data or disk output.
import assert from 'node:assert/strict';
import {loadCodecs,buildExpandedStudy,packets,summarize} from './compact23-recall.mjs';
import {analyzeRecallAllAssignedBounds,auditRecallMissingness,analyzeRecallRecoveryEndpoints,analyzeRecallTippingPoint} from './compact23-recall-tipping.mjs';

const input=process.argv[2];
assert.ok(input,'Usage: compact23-recall-integration-smoke.mjs FROZEN_INPUT');
const codecs=loadCodecs(input),key=buildExpandedStudy(codecs,3,{itemCount:8,itemsPerParticipant:8});
const files=[];
for(let c=0;c<3;c++){
 const slots=key.slots.filter(s=>s.cohort===c);
 for(const [index,slot] of slots.entries()){
  if(index>=2)continue;
  const {recall}=packets(slot);
  Object.assign(recall,{studyEndedAt:'2026-01-01T12:00:00.000Z',
   recallStartedAt:index===0?'2026-01-02T12:00:00.000Z':'2026-01-02T19:00:00.000Z',
   recallEndedAt:index===0?'2026-01-02T12:05:00.000Z':'2026-01-02T19:05:00.000Z',followedProtocol:true});
  recall.items.forEach((item,i)=>{
   const expected=slot.items[i];
   item.response=i===0?null:i===1?'':i===2?expected.text.toLowerCase().replaceAll('.',''):expected.text;
  });
  files.push(recall);
 }
}
const summary=summarize(key,files,codecs);
assert.equal(summary.decoderRoutes,'legacy-and-payload-unique-v1');
assert.equal(summary.plannedSlots,24);
assert.equal(summary.submittedSlots,6);
assert.equal(summary.eligibleSlots,3);
assert.equal(summary.observations.length,48);
const audit=auditRecallMissingness(key,summary);
assert.equal(audit.participantFlow.unsubmitted,18);
assert.equal(audit.participantFlow.ineligible,3);
assert.equal(audit.participantFlow.eligible,3);
assert.equal(audit.ineligibilityReasons.late,3);
const total=k=>audit.byCodec.compact23[k]+audit.byCodec.control24[k];
assert.equal(total('assigned'),192);
assert.equal(total('observed'),21);
assert.equal(total('unsubmitted'),144);
assert.equal(total('ineligible'),24);
assert.equal(total('skipped'),3);
assert.equal(total('blankAttempts'),3);
const bounds=analyzeRecallAllAssignedBounds(key,summary);
assert.ok(Math.abs(bounds.identificationInterval.width-audit.identificationWidth.width)<1e-12);
const recovery=analyzeRecallRecoveryEndpoints(key,summary);
assert.equal(Object.keys(recovery.endpoints).length,6);
assert.equal(recovery.payloadUniqueRouteComparison.control24.additionalCorrect,0);
for(const c of ['compact23','control24']){
 const j=recovery.payloadUniqueRouteComparison[c];
 assert.equal(j.observed,audit.byCodec[c].observed);
 assert.ok(j.payloadUniqueCorrect>=j.legacyCorrect);
 assert.equal(recovery.endpoints.payloadUniqueWrongAccepted.byCodec[c].successes,0);
}
const mi=analyzeRecallTippingPoint(key,summary,{imputations:20,commonShifts:[0],differentialShifts:[-.1,0]});
assert.equal(mi.sensitivityGrid.length,2);
assert.equal(mi.population.eligibleParticipants,3);
const empty=summarize(key,[],codecs);
assert.equal(auditRecallMissingness(key,empty).participantFlow.unsubmitted,24);
const emptyRecovery=analyzeRecallRecoveryEndpoints(key,empty);
assert.equal(emptyRecovery.endpoints.payloadUniqueRecovery.byCodec.compact23.observedRate,null);
assert.deepEqual(emptyRecovery.endpoints.payloadUniqueRecovery.allAssignedContrast.identificationInterval,{lower:-1,upper:1,width:2});
console.log('Frozen-codec synthetic recall integration: scorer, missingness, bounds, recovery endpoints and MI passed.');
