// Locked eight-finalist panel plus two frozen baselines; public fixtures only.
import assert from 'node:assert/strict';
import {readFileSync,mkdirSync,writeFileSync} from 'node:fs';
import {join} from 'node:path';
import {createHash} from 'node:crypto';
import {compileGenome,syntheticFixtures,validateCandidate} from './functional-genome.mjs';
import {verifyConstruction} from './functional-certificate.mjs';
import {loadCodecs} from './compact23-recall.mjs';
import {trainQuality,scoreStory} from './quality-model.mjs';
import {validateLexicalEvidence,lexicalConfusions,scoreRecallDistinctiveness} from './lexical-fitness.mjs';
import {validateSemanticEmbeddings} from './semantic-quality-features.mjs';
import {createSemanticDistinctivenessScorer} from './semantic-distinctiveness.mjs';
import {panelFixtures,pairedSummary,METRICS} from './fixed-fitness-panel.mjs';
import {pairedRiskDifferences,RISK_KEYS} from './recall-risk-attribution.mjs';
const [frozen,extended,out,originalPanel]=process.argv.slice(2);assert.ok(frozen&&extended&&out,'Usage: benchmark-fixed-fitness-panel.mjs FROZEN EXTENDED OUT [ORIGINAL_PANEL_DIR]');
const sha=b=>createHash('sha256').update(b).digest('hex');
function checked(path,digest){const b=readFileSync(path);assert.equal(sha(b),digest,'Pinned file mismatch: '+path);return b;}
const ledgerBytes=readFileSync(new URL('../../docs/research-paper/matched-fitness-extended-results-v1.json',import.meta.url));
const ledger=JSON.parse(ledgerBytes),src=ledger.source;
const previous=JSON.parse(checked(join(extended,'fitness-results/report.json'),src.reportSha256));
assert.equal(previous.profile,'extended');assert.equal(previous.source.compactId,ledger.compactId);
assert.equal(previous.source.controlId,ledger.controlId);
assert.deepEqual(previous.source.evidenceSha256,src.evidenceSha256);
const found=new Map();
for(const run of previous.runs){
 const lock=JSON.parse(checked(join(extended,'fitness-results/selection-'+run.seed+'.json'),src.lockSha256[run.seed]));
 assert.deepEqual(lock,run.locked);
 for(const arm of run.arms){
  assert.deepEqual(arm.finalists.map(f=>f.id),lock.find(x=>x.arm===arm.arm).ids);
  for(const f of arm.finalists)if(f.id!==ledger.compactId){
   if(found.has(f.id))assert.deepEqual(found.get(f.id),{seed:run.seed,f});
   found.set(f.id,{seed:run.seed,f});
  }
 }
}
assert.equal(found.size,8);assert.equal(ledger.candidates.length,8);
for(const row of ledger.candidates){
 const {seed,f}=found.get(row.id);assert.equal(seed,row.seed);
 assert.deepEqual(METRICS.map(k=>f.holdout[k]),row.holdout);
 assert.deepEqual(f.bounds,row.bounds);assert.deepEqual(f.validation,row.validation);assert.equal(f.checksumBits,row.checksumBits);
}
for(const [file,digest] of Object.entries(src.frozenFileSha256))checked(join(frozen,file),digest);
loadCodecs(frozen);
const evidence=join(extended,'fitness-evidence');
const lexical=validateLexicalEvidence(JSON.parse(checked(join(evidence,'pronunciation.json'),src.evidenceSha256.pronunciation)));
const semantic=validateSemanticEmbeddings(JSON.parse(checked(join(evidence,'semantic-embeddings.json'),src.evidenceSha256.embeddings)));
checked(join(evidence,'vocabulary.txt'),src.evidenceSha256.vocabulary);
const labels=JSON.parse(checked(new URL('./quality-labels-v0.json',import.meta.url),src.labelsSha256));
const {model}=trainQuality(labels);
const fixtures=panelFixtures(),fixtureDigest=sha(JSON.stringify(fixtures));
const panel=[
 {id:ledger.compactId,family:'NubFable',role:'Compact23',genome:JSON.parse(readFileSync(join(frozen,'minimized-mixed.genome.json')))},
 {id:ledger.controlId,family:'NubFable',role:'Control24',genome:JSON.parse(readFileSync(join(frozen,'baseline.genome.json')))},
 ...ledger.candidates.map(row=>({id:row.id,family:'GlimmerFable',role:'extended-finalist',genome:JSON.parse(checked(join(extended,'fitness-results',row.id+'.genome.json'),row.fileSha256))}))
];
assert.equal(new Set(panel.map(x=>x.id)).size,10);
mkdirSync(out,{recursive:true});
const lock={schema:'BFL-fixed-panel-lock/1',ledgerSha256:sha(ledgerBytes),fixtureDigest,fixturesPerSize:32,models:panel.map(({id,family,role})=>({id,family,role}))};
writeFileSync(join(out,'panel-lock.json'),JSON.stringify(lock,null,2)+'\n',{flag:'wx'});
const results=[],riskRows=[];
const original=originalPanel?JSON.parse(checked(join(originalPanel,'report.json'),'e8b9be9898cae583a80d21e06471dda9220bca7d419f336d3a727449592c4bc6')):null;
if(original){assert.deepEqual(JSON.parse(checked(join(originalPanel,'panel-lock.json'),'1653d5e3d94a81774719f2a32c84a3c9e9271cca609a33f1c4a148f47877ef97')),lock);assert.deepEqual(original.lock,lock);}
for(const row of panel){
 const c=compileGenome(row.genome);assert.equal(c.id,row.id);
 const cert=verifyConstruction(row.genome);assert.equal(cert.status,'construction-verified');assert.equal(cert.checksumBits,32);
 if(row.role==='extended-finalist')assert.deepEqual(cert.sizes.map(({size,maxWords})=>({size,maxWords})),ledger.candidates.find(x=>x.id===row.id).bounds);
 const gate=validateCandidate(row.genome,{fixtures:syntheticFixtures(0)});
 assert.equal(gate.status,'tested');assert.equal(gate.mutationAccepts,0);
 const confusions=lexicalConfusions(lexical,row.genome),semanticScorer=createSemanticDistinctivenessScorer(row.genome,semantic);
 const risks=[];
 const scores=fixtures.map(({bytes,index,payload})=>{
  const encoded=c.run('encode',[payload]).value;assert.equal(encoded.tag,'some');
  const back=c.run('decode',[encoded.value]).value;assert.equal(back.tag,'some');assert.equal(back.value,payload);
  const {riskAttribution,...p}=scoreRecallDistinctiveness(lexical,encoded.value,confusions.confusable,{includeRiskAttribution:Boolean(original)}),s=semanticScorer.score(encoded.value);
  if(original)risks.push({bytes,fixture:bytes+':'+index,tokens:riskAttribution.tokens,masks:riskAttribution.masks});
  const words=encoded.value.trim().split(/\s+/).length;
  assert.ok(words<=cert.sizes.find(x=>x.size===bytes).maxWords);
  return {bytes,fixture:bytes+':'+index,words,coherent:scoreStory(model,encoded.value).coherent,...p,...s};
 });
 results.push({id:row.id,family:row.family,role:row.role,bounds:cert.sizes.map(({size,maxWords})=>({size,maxWords})),checksumBits:32,validation:{tests:gate.tests,mutations:gate.mutations,mutationAccepts:gate.mutationAccepts},scores});
 if(original)riskRows.push({id:row.id,family:row.family,role:row.role,risks});
 console.log('Scored '+row.id+' ('+scores.length+' public fixtures)');
}
const report={schema:'BFL-fixed-fitness-panel/1',lock,models:results.map(row=>({...row,vsCompact23:pairedSummary(results[0].scores,row.scores),vsControl24:pairedSummary(results[1].scores,row.scores)})),limitations:'Fixed public panel, descriptive paired proxy differences only. No winner selection, human recall measurement, model promotion or private test set.'};
if(original){
 assert.deepEqual(report,original,'Existing fixed-panel scores changed during diagnostic replay');
 const diagnostic={schema:'BFL-fixed-panel-recall-risk-attribution/1',source:{runId:52218196032,artifactId:18019950091,reportSha256:'e8b9be9898cae583a80d21e06471dda9220bca7d419f336d3a727449592c4bc6',lock},riskKeys:RISK_KEYS,models:riskRows.map(row=>{
  const byWidth=pairedRiskDifferences(riskRows[0].risks,row.risks);
  const originalRow=original.models.find(m=>m.id===row.id);
  for(const bytes of [32,33])assert.ok(Math.abs(byWidth[bytes].deltaRecallDistinctiveness-originalRow.vsCompact23[bytes].recallDistinctiveness.meanDelta)<1e-10);
  return {...row,vsCompact23:byWidth};
 }),limitations:'Equal allocation of overlapping flags is exact accounting of the existing proxy only, not causal memory-error attribution. No candidate selection or changed scoring.'};
 writeFileSync(join(out,'risk-attribution.json'),JSON.stringify(diagnostic,null,2)+'\n',{flag:'wx'});
}
writeFileSync(join(out,'report.json'),JSON.stringify(report,null,2)+'\n',{flag:'wx'});
