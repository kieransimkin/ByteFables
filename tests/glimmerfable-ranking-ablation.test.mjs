import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync,mkdirSync,writeFileSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {compareMatchedAblation} from '../experiments/mnemonic/glimmerfable-ranking-ablation-summary.mjs';

function fixture(root,name,control,policy,changes={}){
 const dir=join(root,name);const dataDir=changes.nested?join(dir,'census-results'):dir;const reportDir=join(dataDir,'qualification');mkdirSync(reportDir,{recursive:true});
 const dimensions=control==='pair-only'?2:4;
 const exchange={
  status:'complete',
  candidateRanking:control==='pair-only'?'single-insertion-pair-product-v1':'single-insertion-all-capacities-product-v2',
  candidateRankingDimensions:[dimensions],candidateRankingScope:control==='pair-only'?'pair-only':'all-capacities',
  liveCapacityDimensions:changes.liveCapacityDimensions??4,
  capacityRankedSweeps:[true],checks:changes.checks??120,checkBudget:200000,
  massChecks:changes.massChecks??12,massCheckBudget:128,candidateCap:24,sweepBudget:3,
  massRefusals:changes.massRefusals??0,sweepExchanges:[1],truncatedBuckets:2
 };
 const inputs={evidenceSha256:'evidence',manifestSha256:'manifest',frozenSha256:'frozen',
  rolePolicySha256:changes.rolePolicySha256??'roles',scenePolicySha256:'scene',
  openingSha256:['opening-a','opening-b'],wordnetVersion:'3.0',inputWords:1000};
 const report={
  schema:'BFL-glimmerfable-entropy-branching/1',manifestSha256:'manifest',
  paletteSha256:name,candidateRankingControl:control,candidateRankingGuard:'four-dimensional',
  paletteInputs:inputs,policy,strategy:'conflict-portfolio',
  variant:control==='pair-only'?'actor-adaptive-pair-only-portfolio':'actor-adaptive-portfolio',
  portfolio:{
   baselineWords:100,baselineWordsSha256:'baseline-set',selectedWords:changes.selectedWords??102,
   selectedWordsSha256:name+'-selected',selectedOrdering:'role-per-pressure',
   requiredSlots:['actor','adjective','action'],baselineGroupPairMass:[1000,900],
   baselineActorTripleMass:[500,400],selectedGroupPairMass:[1100,1000],
   selectedActorTripleMass:[600,500],candidates:[{ordering:'role-per-pressure',admissible:true}],
   exchange
  },
  results:[
   {cap:6,floor:250,status:'qualified',schedule:changes.exactSchedule??[24,25,170,175],vocabulary:800,targetMet:false,id:name+'-exact'},
   {cap:5,floor:253,status:'qualified',schedule:changes.strictSchedule??[24,25,171,176],vocabulary:790,targetMet:false,id:name+'-strict'}
  ]
 };
 writeFileSync(join(reportDir,'report.json'),JSON.stringify(report));
 const time='User time (seconds): 2.5\nSystem time (seconds): 0.5\nElapsed (wall clock) time (h:mm:ss or m:ss): 0:03.00\nMaximum resident set size (kbytes): 123456\nExit status: 0\n';
 writeFileSync(join(dataDir,'palette-resource-usage.txt'),time);
 writeFileSync(join(dataDir,'resource-usage.txt'),time);
 return dir;
}
function withFixtures(fn){
 const root=mkdtempSync(join(tmpdir(),'glimmerfable-ablation-'));
 try{return fn(root);}finally{rmSync(root,{recursive:true,force:true});}
}
test('matched ablation accepts pair-only ranking with the same four-dimensional live guard',()=>{
 withFixtures(root=>{
  const pe=fixture(root,'pair-exact','pair-only','exact',{checks:200,massChecks:16,massRefusals:2,nested:true});
  const fe=fixture(root,'full-exact','four-dimensional','exact',{checks:150,massChecks:10});
  const pn=fixture(root,'pair-near','pair-only','near-phone',{checks:220,massChecks:18,massRefusals:3});
  const fn=fixture(root,'full-near','four-dimensional','near-phone',{checks:160,massChecks:11});
  const summary=compareMatchedAblation(pe,fe,pn,fn);
  assert.equal(summary.matched,true);
  assert.equal(summary.exact.pairOnly.exchange.candidateRankingDimensions[0],2);
  assert.equal(summary.exact.fourDimensional.exchange.candidateRankingDimensions[0],4);
  assert.equal(summary.exact.pairOnly.exchange.liveCapacityDimensions,4);
  assert.equal(summary.exact.fourDimensional.exchange.liveCapacityDimensions,4);
  assert.deepEqual(summary.nearPhone.outcomes[0].pairOnly.schedule,[24,25]);
 });
});
test('matched ablation refuses different lexical inputs',()=>{
 withFixtures(root=>{
  const pe=fixture(root,'pair-exact','pair-only','exact');
  const fe=fixture(root,'full-exact','four-dimensional','exact',{rolePolicySha256:'different-roles'});
  const pn=fixture(root,'pair-near','pair-only','near-phone');
  const fn=fixture(root,'full-near','four-dimensional','near-phone');
  assert.throws(()=>compareMatchedAblation(pe,fe,pn,fn),/input provenance differs/);
 });
});
test('matched ablation refuses a control that changes the live actor guard',()=>{
 withFixtures(root=>{
  const pe=fixture(root,'pair-exact','pair-only','exact',{liveCapacityDimensions:2});
  const fe=fixture(root,'full-exact','four-dimensional','exact');
  const pn=fixture(root,'pair-near','pair-only','near-phone');
  const fn=fixture(root,'full-near','four-dimensional','near-phone');
  assert.throws(()=>compareMatchedAblation(pe,fe,pn,fn));
 });
});
