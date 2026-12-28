// Full locked local-search family crossed with native checksum placement.
import assert from 'node:assert/strict';
import {readFileSync,mkdirSync,writeFileSync} from 'node:fs';
import {join} from 'node:path';
import {createHash} from 'node:crypto';
import {compileGenome,syntheticFixtures,validateCandidate} from './functional-genome.mjs';
import {verifyConstruction} from './functional-certificate.mjs';
import {canonicalJSON} from './functional-ir.mjs';
import {makeSuffixCandidate} from './suffix-candidate.mjs';
import {trainQuality,scoreStory} from './quality-model.mjs';
import {validateLexicalEvidence,lexicalConfusions,scoreRecallDistinctiveness} from './lexical-fitness.mjs';
import {validateSemanticEmbeddings} from './semantic-quality-features.mjs';
import {createSemanticDistinctivenessScorer} from './semantic-distinctiveness.mjs';
import {panelFixtures,pairedSummary} from './fixed-fitness-panel.mjs';
import {summarize} from './summarize-directed-pruning.mjs';
import {makePublicFixtures} from './matched-fitness-search.mjs';
import {compareEncodings,summarizeMapping,decomposeMapping,aggregateMapping} from './encoding-stability.mjs';
const [frozen,local,qualified,out]=process.argv.slice(2);
assert.ok(frozen&&local&&qualified&&out,'Usage: benchmark-native-suffix-panel.mjs FROZEN LOCAL QUALIFIED OUT');
const sha=x=>createHash('sha256').update(x).digest('hex');
const checked=(p,h)=>{const b=readFileSync(p);assert.equal(sha(b),h,'Pinned file mismatch: '+p);return b;};
const readLedger=name=>JSON.parse(readFileSync(new URL('../../docs/research-paper/'+name,import.meta.url)));
const ledger=readLedger('local-semantic-results-v1.json'),q=readLedger('suffix-qualification-results-v1.json');
const root=join(local,'fitness-results'),raw=checked(join(root,'report.json'),ledger.source.reportSha256),previous=JSON.parse(raw);
assert.equal(previous.profile,'local-semantic-pruning');
const load=id=>checked(join(root,id+'.genome.json'),ledger.source.genomeSha256[id]);
const summary=summarize(previous,seed=>readFileSync(join(root,'selection-'+seed+'.json')),load);
assert.deepEqual(summary.genomeSha256,ledger.source.genomeSha256);assert.equal(summary.selectedSlots,23);
const qualifiedReport=JSON.parse(checked(join(qualified,'report.json'),q.source.reportSha256));
assert.equal(qualifiedReport.models[1].id,q.candidateId);
const nativeSuffix=JSON.parse(checked(join(qualified,q.candidateId+'.genome.json'),q.source.candidateFileSha256));
const baseline=JSON.parse(checked(join(frozen,'minimized-mixed.genome.json'),previous.source.frozenFileSha256['minimized-mixed.genome.json']));
assert.equal(sha(canonicalJSON(baseline)),q.referenceId);
assert.equal(canonicalJSON(makeSuffixCandidate(baseline)),canonicalJSON(nativeSuffix));
const evidence=join(local,'fitness-evidence'),pins=previous.source;
const lexical=validateLexicalEvidence(JSON.parse(checked(join(evidence,'pronunciation.json'),pins.evidenceSha256.pronunciation)));
const semantic=validateSemanticEmbeddings(JSON.parse(checked(join(evidence,'semantic-embeddings.json'),pins.evidenceSha256.embeddings)));
checked(join(evidence,'vocabulary.txt'),pins.evidenceSha256.vocabulary);
const {model}=trainQuality(JSON.parse(checked(new URL('./quality-labels-v0.json',import.meta.url),pins.labelsSha256)));
const widths=[32,33],n=64;
const fixtures=widths.flatMap(bytes=>Array.from({length:n},(_,index)=>{const key='BFL-native-suffix-panel/1:'+bytes+':'+index;return {bytes,index,payload:(sha(key)+sha(key+':extra')).slice(0,bytes*2)};}));
const old=new Set([...panelFixtures(64).map(f=>f.payload),...widths.flatMap(bytes=>Array.from({length:64},(_,i)=>{const key='BFL-glimmerfable-weighted-fixed-panel/1:'+bytes+':'+i;return (sha(key)+sha(key+':extra')).slice(0,bytes*2);})),...previous.config.seeds.flatMap(seed=>['selection','holdout'].flatMap(split=>makePublicFixtures(seed,split,split==='selection'?32:64,sha))),...syntheticFixtures(0),...widths.flatMap(bytes=>Array.from({length:16},(_,i)=>Array.from({length:Math.ceil(bytes/32)},(_,j)=>sha('BFL-suffix-qualification/1:'+bytes+':'+i+':'+j)).join('').slice(0,bytes*2)))]);
assert.equal(new Set(fixtures.map(f=>f.payload)).size,128);assert.ok(fixtures.every(f=>!old.has(f.payload)));
const ids=[q.referenceId,...Object.keys(ledger.source.genomeSha256).filter(x=>x!==q.referenceId).sort()];assert.equal(ids.length,18);
const pairs=ids.map(id=>{
 const prefix=id===q.referenceId?baseline:JSON.parse(load(id)),suffix=makeSuffixCandidate(prefix);
 assert.equal(sha(canonicalJSON(prefix)),id);assert.equal(canonicalJSON(prefix.resources),canonicalJSON(suffix.resources));
 return {sourceId:id,prefix,suffix,suffixId:sha(canonicalJSON(suffix))};
});
assert.equal(pairs[0].suffixId,q.candidateId);assert.equal(new Set(pairs.flatMap(p=>[p.sourceId,p.suffixId])).size,36);
mkdirSync(out,{recursive:true});
const lock={schema:'BFL-native-suffix-panel-lock/1',sourceReportSha256:sha(raw),qualificationReportSha256:q.source.reportSha256,fixtureSha256:sha(JSON.stringify(fixtures)),fixturesPerWidth:n,pairs:pairs.map(p=>({prefixId:p.sourceId,suffixId:p.suffixId})),seedLocks:summary.lockSha256};
writeFileSync(join(out,'panel-lock.json'),JSON.stringify(lock,null,2)+'\n',{flag:'wx'});
const baselineTexts={},results=[];
for(const pair of pairs){
 const scores={},mapping={},metadata={};
 for(const placement of ['prefix','suffix']){
  const genome=pair[placement],codec=compileGenome(genome),id=placement==='prefix'?pair.sourceId:pair.suffixId;assert.equal(codec.id,id);
  const cert=verifyConstruction(genome);assert.equal(cert.status,'construction-verified');assert.equal(cert.checksumBits,32);assert.deepEqual(cert.sizes.map(({size,maxWords})=>({size,maxWords})),previous.source.caps);
  const gate=validateCandidate(genome,{fixtures:syntheticFixtures(0)});assert.equal(gate.status,'tested',gate.reason);assert.equal(gate.mutationAccepts,0);
  const confusions=lexicalConfusions(lexical,genome),scorer=createSemanticDistinctivenessScorer(genome,semantic);
  const observations=[];
  scores[placement]=fixtures.map(({bytes,index,payload},i)=>{
   const enc=codec.run('encode',[payload]).value;assert.equal(enc.tag,'some');assert.deepEqual(codec.run('decode',[enc.value]).value,{tag:'some',value:payload});
   const words=enc.value.trim().split(/\s+/).length;assert.equal(words,cert.sizes.find(x=>x.size===bytes).maxWords);
   if(pair.sourceId===q.referenceId)(baselineTexts[placement]??=[]).push(enc.value);
   observations.push({bytes,index,...compareEncodings(baselineTexts[placement][i],enc.value)});
   const p=scoreRecallDistinctiveness(lexical,enc.value,confusions.confusable),s=scorer.score(enc.value);
   return {bytes,fixture:bytes+':'+index,words,coherent:scoreStory(model,enc.value).coherent,...p,...s};
  });
  mapping[placement]={id,observations,byWidth:Object.fromEntries(widths.map(w=>[w,summarizeMapping(observations.filter(r=>r.bytes===w))]))};
  metadata[placement]={id,bounds:cert.sizes.map(({size,maxWords})=>({size,maxWords})),checksumBits:32,validation:{tests:gate.tests,mutations:gate.mutations,mutationAccepts:gate.mutationAccepts}};
 }
 results.push({sourceId:pair.sourceId,metadata,scores,mapping,suffixMinusPrefix:pairedSummary(scores.prefix,scores.suffix)});
 console.log('Scored both native layouts for '+pair.sourceId);
}
const policies=previous.config.policies;
const runs=previous.runs.map(run=>({seed:run.seed,arms:run.arms.map(a=>({policy:a.arm,ids:a.finalists.map(f=>f.id)}))}));
const byPolicy=Object.fromEntries(policies.map(policy=>[policy,Object.fromEntries(widths.map(w=>[w,Object.fromEntries(['prefix','suffix'].map(l=>[l,aggregateMapping(runs.map(r=>{
 const ids=r.arms.find(a=>a.policy===policy).ids;
 return decomposeMapping(ids.map(id=>results.find(x=>x.sourceId===id).mapping[l]),l==='prefix'?q.referenceId:q.candidateId,w);
}))]))]))]));
const report={schema:'BFL-native-suffix-panel/1',lock,results,runs,byPolicy,limitations:'Native placement contrast across the same locked grammar pairs and fresh common public fixtures. Genome ID and checksum domain change with layout. No ranking, new evolution, production migration or human-memory inference. Conditional policy means have explicit denominators and reuse shared genomes.'};
writeFileSync(join(out,'report.json'),JSON.stringify(report,null,2)+'\n',{flag:'wx'});
