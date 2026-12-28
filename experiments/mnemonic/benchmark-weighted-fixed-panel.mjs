// All locked weighted-pruning finalists plus two frozen baselines; public fixtures only.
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
import {summarize} from './summarize-directed-pruning.mjs';
import {makePublicFixtures} from './matched-fitness-search.mjs';
const [frozen,input,out]=process.argv.slice(2);assert.ok(frozen&&input&&out,'Usage: benchmark-weighted-fixed-panel.mjs FROZEN WEIGHTED OUT');
const sha=b=>createHash('sha256').update(b).digest('hex');
function checked(path,digest){const b=readFileSync(path);assert.equal(sha(b),digest,'Pinned file mismatch: '+path);return b;}
const ledgerBytes=readFileSync(new URL('../../docs/research-paper/weighted-pruning-results-v1.json',import.meta.url)),ledger=JSON.parse(ledgerBytes),src=ledger.source;
const resultDir=join(input,'fitness-results');
const previous=JSON.parse(checked(join(resultDir,'report.json'),src.reportSha256));
assert.equal(previous.profile,'weighted-pruning');
const summary=summarize(previous,seed=>readFileSync(join(resultDir,'selection-'+seed+'.json')),id=>checked(join(resultDir,id+'.genome.json'),src.genomeSha256[id]));
assert.equal(summary.selectedSlots,22);assert.deepEqual(summary.attemptCounts,{qualified:67,duplicate:5,rejected:0});assert.deepEqual(summary.genomeSha256,src.genomeSha256);
const found=new Set();
for(const [i,r] of summary.runs.entries()){
 const l=ledger.runs[i];assert.equal(r.seed,l.seed);assert.equal(summary.lockSha256[r.seed],l.lockSha256);
 for(const [j,a] of r.arms.entries()){
  const expected=l.arms[j];assert.equal(a.policy,expected.policy);
  assert.deepEqual(a.finalists.map(f=>f.id),expected.finalists.map(f=>f.id));
  assert.deepEqual(a.attempts.filter(p=>p.operator==='pruning').map(p=>({word:p.proposal.word,edgeCount:p.proposal.edgeCount,partners:p.proposal.homophonePartners,status:p.status})),expected.pruning);
  for(const [k,f] of a.finalists.entries()){
   for(const [wi,w] of [32,33].entries())for(const [mi,m] of ledger.columns.entries())assert.ok(Math.abs(f.delta[w][m]*100-expected.finalists[k].delta[wi][mi])<1e-7);
   if(f.id!==ledger.incumbent)found.add(f.id);
  }
 }
}
assert.equal(found.size,11);
for(const [file,digest] of Object.entries(src.frozenFileSha256))checked(join(frozen,file),digest);
loadCodecs(frozen);
const evidence=join(input,'fitness-evidence');
const lexical=validateLexicalEvidence(JSON.parse(checked(join(evidence,'pronunciation.json'),src.evidenceSha256.pronunciation)));
const semantic=validateSemanticEmbeddings(JSON.parse(checked(join(evidence,'semantic-embeddings.json'),src.evidenceSha256.embeddings)));
checked(join(evidence,'vocabulary.txt'),src.evidenceSha256.vocabulary);
const labels=JSON.parse(checked(new URL('./quality-labels-v0.json',import.meta.url),src.labelsSha256));
const {model}=trainQuality(labels);
const fixtures=[32,33].flatMap(bytes=>Array.from({length:64},(_,index)=>{const domain='BFL-glimmerfable-weighted-fixed-panel/1:'+bytes+':'+index;return {bytes,index,payload:(sha(domain)+sha(domain+':extra')).slice(0,bytes*2)};}));
const previousFixtures=new Set([...panelFixtures(64).map(f=>f.payload),...previous.config.seeds.flatMap(seed=>['selection','holdout'].flatMap(split=>makePublicFixtures(seed,split,split==='selection'?16:32,sha)))]);
assert.equal(new Set(fixtures.map(f=>f.payload)).size,128);assert.ok(fixtures.every(f=>!previousFixtures.has(f.payload)));
const panel=[
 {id:ledger.incumbent,family:'NubFable',role:'Compact23',genome:JSON.parse(readFileSync(join(frozen,'minimized-mixed.genome.json')))},
 {id:ledger.control,family:'NubFable',role:'Control24',genome:JSON.parse(readFileSync(join(frozen,'baseline.genome.json')))},
 ...[...found].sort().map(id=>({id,family:'GlimmerFable',role:'weighted-search-finalist',genome:JSON.parse(checked(join(resultDir,id+'.genome.json'),src.genomeSha256[id]))}))
];
assert.equal(new Set(panel.map(x=>x.id)).size,13);
mkdirSync(out,{recursive:true});
const lock={schema:'BFL-weighted-fixed-panel-lock/1',ledgerSha256:sha(ledgerBytes),sourceReportSha256:src.reportSha256,fixtureDigest:sha(JSON.stringify(fixtures)),fixturesPerSize:64,models:panel.map(({id,family,role})=>({id,family,role}))};
writeFileSync(join(out,'panel-lock.json'),JSON.stringify(lock,null,2)+'\n',{flag:'wx'});
const results=[];
for(const row of panel){
 const c=compileGenome(row.genome);assert.equal(c.id,row.id);
 const cert=verifyConstruction(row.genome);assert.equal(cert.status,'construction-verified');assert.equal(cert.checksumBits,32);
 if(row.role==='weighted-search-finalist')assert.deepEqual(cert.sizes.map(({size,maxWords})=>({size,maxWords})),previous.source.caps);
 const gate=validateCandidate(row.genome,{fixtures:syntheticFixtures(0)});assert.equal(gate.status,'tested');assert.equal(gate.mutationAccepts,0);
 const confusions=lexicalConfusions(lexical,row.genome),semanticScorer=createSemanticDistinctivenessScorer(row.genome,semantic);
 const scores=fixtures.map(({bytes,index,payload})=>{
  const encoded=c.run('encode',[payload]).value;assert.equal(encoded.tag,'some');
  const back=c.run('decode',[encoded.value]).value;assert.equal(back.tag,'some');assert.equal(back.value,payload);
  const p=scoreRecallDistinctiveness(lexical,encoded.value,confusions.confusable),s=semanticScorer.score(encoded.value);
  const words=encoded.value.trim().split(/\s+/).length;assert.ok(words<=cert.sizes.find(x=>x.size===bytes).maxWords);
  return {bytes,fixture:bytes+':'+index,words,coherent:scoreStory(model,encoded.value).coherent,...p,...s};
 });
 results.push({id:row.id,family:row.family,role:row.role,bounds:cert.sizes.map(({size,maxWords})=>({size,maxWords})),checksumBits:32,validation:{tests:gate.tests,mutations:gate.mutations,mutationAccepts:gate.mutationAccepts},scores});
 console.log('Scored '+row.id+' ('+scores.length+' public fixtures)');
}
const report={schema:'BFL-weighted-fixed-fitness-panel/1',lock,models:results.map(row=>({...row,vsCompact23:pairedSummary(results[0].scores,row.scores),vsControl24:pairedSummary(results[1].scores,row.scores)})),limitations:'Fixed public panel, descriptive paired proxy differences only. No winner selection, human recall measurement, model promotion or private test set.'};
writeFileSync(join(out,'report.json'),JSON.stringify(report,null,2)+'\n',{flag:'wx'});
