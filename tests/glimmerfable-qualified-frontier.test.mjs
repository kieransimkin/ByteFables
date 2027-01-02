import test from 'node:test';
import assert from 'node:assert/strict';
import {pareto,tally,VIEWS,compareArchived} from '../experiments/mnemonic/glimmerfable-qualified-frontier.mjs';

test('non-dominance preserves tradeoffs and ties; removes dominated rows',()=>{
 const rows=[{key:'short',words:22,correct:0},{key:'robust',words:24,correct:2},{key:'dominated',words:25,correct:2},{key:'tie',words:24,correct:2},{key:'bad',words:23,correct:0}];
 assert.deepEqual(pareto(rows,[{field:'words',direction:-1},{field:'correct',direction:1}]),['robust','short','tie']);
 assert.throws(()=>pareto(rows,[{field:'missing',direction:1}]));
 assert.throws(()=>pareto(rows,[{field:'words',direction:0}]));
 assert.deepEqual(pareto([],VIEWS.recovery),[]);
});

test('evidence accounting separates ambiguity, budget and wrong payloads',()=>{
 const rows=['correct-repair','correct-direct','payload-ambiguous','budget','wrong-repair','wrong-direct','invalid','no-valid-payload'].map(outcome=>({outcome}));
 const r=tally(rows,8);assert.equal(r.correct,2);assert.equal(r.wrong,2);assert.equal(r.outcomes.budget,1);
 assert.throws(()=>tally(rows,9));assert.throws(()=>tally([{outcome:'unknown'}],1));
});

test('archived held-out panel reconciles all 2,048 trials and candidate censuses',()=>{
 const r=compareArchived();
 assert.equal(r.schema,'BFL-glimmerfable-qualified-frontier/2');
 assert.equal(r.heldoutPanel.trials,2048);
 assert.equal(r.heldoutPanel.perChecksumWidth,512);
 assert.equal(r.heldoutPanel.grammarArms,16);
 assert.equal(r.records.length,32);
 assert.equal(r.heldoutPanel.outcomeTotals.correct,1620);
 assert.equal(r.heldoutPanel.outcomeTotals.ambiguous,423);
 assert.equal(r.heldoutPanel.outcomeTotals.budget,5);
 assert.equal(r.heldoutPanel.outcomeTotals.canonicalCandidateComparisons,845288);
 assert.equal(r.heldoutPanel.outcomeTotals.examinedCandidates,29737983);
 assert.equal(r.heldoutPanel.noWrongRepairs,true);
 assert.deepEqual(r.heldoutPanel.byChecksumWidth['8'].outcomes,{'correct-repair':128,'payload-ambiguous':382,budget:2});
 assert.deepEqual(r.heldoutPanel.byChecksumWidth['16'].outcomes,{'correct-repair':470,'payload-ambiguous':41,budget:1});
 assert.deepEqual(r.heldoutPanel.byChecksumWidth['24'].outcomes,{'correct-repair':512,'payload-ambiguous':0,budget:0});
 assert.deepEqual(r.heldoutPanel.byChecksumWidth['32'].outcomes,{'correct-repair':510,'payload-ambiguous':0,budget:2});
 assert.equal(r.heldoutPanel.byChecksumWidth['8'].examinedCandidates,7984171);
 assert.equal(r.heldoutPanel.byChecksumWidth['16'].examinedCandidates,6705693);
 assert.equal(r.heldoutPanel.byChecksumWidth['24'].examinedCandidates,7033487);
 assert.equal(r.heldoutPanel.byChecksumWidth['32'].examinedCandidates,8014632);
 assert.equal(r.heldoutPanel.byChecksumWidth['8'].canonicalCandidateComparisons,132410);
 assert.equal(r.heldoutPanel.byChecksumWidth['16'].canonicalCandidateComparisons,189063);
 assert.equal(r.heldoutPanel.byChecksumWidth['24'].canonicalCandidateComparisons,301967);
 assert.equal(r.heldoutPanel.byChecksumWidth['32'].canonicalCandidateComparisons,221848);
 assert.deepEqual(r.heldoutPanel.byPositionInformation['known-position'].outcomes,{'correct-repair':821,'payload-ambiguous':203,budget:0});
 assert.deepEqual(r.heldoutPanel.byPositionInformation['unknown-position'].outcomes,{'correct-repair':799,'payload-ambiguous':220,budget:5});
});

test('per-size outcomes and candidate records remain distinct',()=>{
 const r=compareArchived();
 assert.deepEqual(r.heldoutPanel.byPayloadBytes['32'].outcomes,{'correct-repair':736,'payload-ambiguous':284,budget:4});
 assert.deepEqual(r.heldoutPanel.byPayloadBytes['33'].outcomes,{'correct-repair':884,'payload-ambiguous':139,budget:1});
 assert.ok(r.records.every(x=>x.heldoutKnownErasure.cases===32&&x.heldoutUnknownErasure.cases===32));
 assert.ok(r.records.every(x=>x.heldoutKnownCorrect+x.heldoutKnownAmbiguous+x.heldoutKnownBudget===32));
 assert.ok(r.records.every(x=>x.heldoutUnknownCorrect+x.heldoutUnknownAmbiguous+x.heldoutUnknownBudget===32));
 assert.equal(r.productionChecksumBits,32);
 assert.equal(r.selectedModel,null);
 assert.equal(r.finalModelEligible,false);
 assert.equal(r.humanMemorabilityMeasured,false);
 assert.ok(r.baselineFrontiers[32]&&r.baselineFrontiers[33]);
 assert.ok(r.frontiers[32]&&r.frontiers[33]);
});
