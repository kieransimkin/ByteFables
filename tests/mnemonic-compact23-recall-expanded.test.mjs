import test from 'node:test';
import {readFileSync} from 'node:fs';
import assert from 'node:assert/strict';
import {balancedIncompleteAssignments,simulateExpandedScenario,runExpandedSensitivity,runMissingnessSensitivity} from '../experiments/mnemonic/compact23-recall-expanded.mjs';

const designs=[
 {itemCount:4,itemsPerParticipant:4},
 {itemCount:8,itemsPerParticipant:4},
 {itemCount:8,itemsPerParticipant:6},
 {itemCount:12,itemsPerParticipant:6},
 {itemCount:8,itemsPerParticipant:8},
 {itemCount:16,itemsPerParticipant:8}
];

test('expanded blocks balance participant, item, item-position and position assignments',()=>{
 for(const design of designs){
  const forms=balancedIncompleteAssignments(3,design),q=4*design.itemsPerParticipant/design.itemCount;
  assert.equal(forms.length,8);
  assert.equal(new Set(forms.map(x=>x.slot)).size,8);
  const itemCodec=Array.from({length:design.itemCount},()=>[0,0]);
  const positionCodec=Array.from({length:design.itemsPerParticipant},()=>[0,0]);
  const itemPosition=Array.from({length:design.itemCount},()=>Array.from({length:design.itemsPerParticipant},()=>[0,0]));
  for(const form of forms){
   assert.equal(new Set(form.items.map(x=>x.item)).size,design.itemsPerParticipant);
   assert.equal(form.items.filter(x=>x.codec==='compact23').length,design.itemsPerParticipant/2);
   assert.equal(form.items.filter(x=>x.codec==='control24').length,design.itemsPerParticipant/2);
   for(const exposure of form.items){
    const codec=exposure.codec==='compact23'?0:1;
    itemCodec[exposure.item][codec]++;
    positionCodec[exposure.position][codec]++;
    itemPosition[exposure.item][exposure.position][codec]++;
   }
  }
  for(const counts of itemCodec)assert.deepEqual(counts,[q,q]);
  for(const counts of positionCodec)assert.deepEqual(counts,[4,4]);
  for(const item of itemPosition)for(const counts of item){assert.equal(counts[0],counts[1]);assert.ok(counts[0]===0||counts[0]===1);}
 }
});

test('unsupported incomplete-block dimensions are rejected',()=>{
 assert.throws(()=>balancedIncompleteAssignments(0,{itemCount:10,itemsPerParticipant:4}));
 assert.throws(()=>balancedIncompleteAssignments(0,{itemCount:12,itemsPerParticipant:8}));
 assert.throws(()=>balancedIncompleteAssignments(0,{itemCount:8,itemsPerParticipant:5}));
});

test('expanded repeated-measures simulation is deterministic and reports burden and power',()=>{
 const options={itemCount:12,itemsPerParticipant:6,baseRate:0.6,trueDifference:-0.05,
  margins:[0.1],cohortCounts:[4,8],replications:150,seed:424242};
 const a=simulateExpandedScenario(options),b=simulateExpandedScenario(options);
 assert.deepEqual(a,b);
 assert.equal(a.schema,'BFL-compact23-expanded-recall-simulation/1');
 assert.equal(a.design.participantsPerCohort,8);
 assert.equal(a.design.appearancesPerItemPerCodec,2);
 assert.equal(a.results[0].plannedParticipants,32);
 assert.equal(a.results[0].distinctStories,48);
 assert.equal(a.results[0].plannedStoryExposures,192);
 assert.equal(a.results[0].plannedMinutesPerParticipant,12);
 for(const row of a.results){
  assert.equal(row.methods['available-item participant pairs'].margins.length,1);
  for(const method of Object.values(row.methods)){
   const result=method.margins[0];
   assert.ok(result.power>=0&&result.power<=1);
   assert.ok(result.monteCarloSE>=0&&result.monteCarloSE<=0.5);
   assert.ok(method.meanPairedParticipantsPerCohort>=0&&method.meanPairedParticipantsPerCohort<=8);
  }
  assert.ok(row.meanAvailablePairsPerCohort>=row.meanCompletePairsPerCohort);
 }
});

test('available-item paired analysis retains partial sessions rather than requiring every story',()=>{
 const result=simulateExpandedScenario({itemCount:8,itemsPerParticipant:8,baseRate:0.6,trueDifference:0,
  margins:[0.1],cohortCounts:[8],replications:500,seed:20261228,attrition:0.15,itemMissingProbability:0.15});
 const row=result.results[0];
 assert.ok(row.meanAvailablePairsPerCohort>row.meanCompletePairsPerCohort+1);
});

test('expanded sensitivity grid records multiple designs and treatment scenarios',()=>{
 const r=runExpandedSensitivity({designs:[{name:'short',itemCount:4,itemsPerParticipant:4},{name:'long',itemCount:8,itemsPerParticipant:8}],
  cohortCounts:[4],trueDifferences:[-0.05,0],replications:100,seed:19});
 assert.equal(r.schema,'BFL-compact23-expanded-recall-sensitivity/1');
 assert.equal(r.scenarios.length,4);
 assert.deepEqual(r.scenarios.map(x=>[x.design.name,x.trueDifference]),[
  ['short',-0.05],['short',0],['long',-0.05],['long',0]
 ]);
});

test('worst-case bound includes attrition and adverse imputations for missing items',()=>{
 const result=simulateExpandedScenario({itemCount:8,itemsPerParticipant:8,baseRate:0.6,trueDifference:-0.1,
  margins:[0.1],cohortCounts:[8],replications:300,seed:811,attrition:0.15,itemMissingProbability:0.1});
 const row=result.results[0],available=row.methods['available-item participant pairs'],
  worst=row.methods['worst-case missing-data bound'];
 assert.equal(worst.meanPairedParticipantsPerCohort,8);
 assert.ok(worst.meanDifference<available.meanDifference);
 assert.ok(worst.margins[0].power<=available.margins[0].power);
});

test('missingness sensitivity distinguishes MCAR, outcome-dependent and codec-dependent mechanisms',()=>{
 const r=runMissingnessSensitivity({designs:[{name:'short',itemCount:4,itemsPerParticipant:4}],
  missingnessCases:[
   {name:'MCAR',itemMissingProbability:0.02,incorrectResponseMissingIncrement:0,compact23MissingIncrement:0},
   {name:'MNAR',itemMissingProbability:0.02,incorrectResponseMissingIncrement:0.25,compact23MissingIncrement:0.08}
  ],trueDifferences:[-0.1],cohortCounts:[4,8],replications:100,seed:27});
 assert.equal(r.schema,'BFL-compact23-recall-missingness-sensitivity/1');
 assert.equal(r.scenarios.length,2);
 assert.equal(r.scenarios[1].assumptions.incorrectResponseMissingIncrement,0.25);
 assert.equal(r.scenarios[1].assumptions.compact23MissingIncrement,0.08);
 for(const scenario of r.scenarios){
  assert.ok(scenario.results[0].methods['worst-case missing-data bound']);
  assert.ok(scenario.results[0].methods['available-item participant pairs']);
 }
});

test('committed expanded-design and missingness ledgers pin reproducible CI evidence',()=>{
 const design=JSON.parse(readFileSync(new URL('../docs/research-paper/compact23-expanded-recall-sensitivity-v1.json',import.meta.url)));
 const missing=JSON.parse(readFileSync(new URL('../docs/research-paper/compact23-recall-missingness-sensitivity-v1.json',import.meta.url)));
 assert.equal(design.schema,'BFL-compact23-expanded-recall-sensitivity/1');
 assert.equal(design.replications,1500);assert.equal(design.sourceWorkflowRunId,51995297846);
 assert.equal(design.sourceArtifactId,17930164130);
 assert.match(design.sourceArtifactZipSha256,/^[a-f0-9]{64}$/);
 assert.equal(design.scenarios.length,10);
 const findDesign=(name,difference)=>design.scenarios.find(x=>x.design.name===name&&x.trueDifference===difference);
 const row=(scenario,cohorts)=>scenario.rows.find(x=>x[0]===cohorts);
 const baseline=row(findDesign('current-4x4',-0.05),48);
 const six=row(findDesign('12-item-bank-6-per-person',-0.05),48);
 const eight=row(findDesign('8-item-bank-8-per-person',-0.05),48);
 const sixteen=row(findDesign('16-item-bank-8-per-person',-0.05),48);
 const bankOnly=row(findDesign('8-item-bank-4-per-person',-0.05),48);
 assert.ok(Math.abs(baseline[8][0]-0.574)<0.0001);
 assert.ok(Math.abs(bankOnly[8][0]-0.5587)<0.0001);
 assert.ok(Math.abs(six[8][0]-0.746)<0.0001);
 assert.ok(Math.abs(eight[8][0]-0.8367)<0.0001);
 assert.ok(Math.abs(sixteen[8][0]-0.8247)<0.0001);
 assert.equal(eight[9][0],0);

 assert.equal(missing.schema,'BFL-compact23-recall-missingness-sensitivity/1');
 assert.equal(missing.replications,1000);assert.equal(missing.sourceWorkflowRunId,51995297846);
 assert.equal(missing.sourceArtifactId,17930069702);
 assert.match(missing.sourceArtifactZipSha256,/^[a-f0-9]{64}$/);
 assert.equal(missing.scenarios.length,12);
 const boundary=missing.scenarios.find(x=>x.design.name==='8-item-bank-8-per-person'&&
  x.missingness.name==='failure-dependent missingness'&&x.trueDifference===-0.1).rows.find(x=>x[0]===48);
 assert.ok(Math.abs(boundary[5][0]-0.072)<0.0001);
 assert.ok(Math.abs(boundary[5][2]-(-0.09648))<0.0001);
 assert.equal(boundary[6][0],0);
});
