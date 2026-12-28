// Native suffix stability-objective ablation; historical search remains unchanged.
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {readFileSync,mkdirSync,writeFileSync} from 'node:fs';
import {join} from 'node:path';
import {canonicalJSON} from './functional-ir.mjs';
import {compileGenome,validateCandidate,syntheticFixtures} from './functional-genome.mjs';
import {verifyConstruction} from './functional-certificate.mjs';
import {makeSuffixCandidate} from './suffix-candidate.mjs';
import {rotateWordRanks} from './constructive-search.mjs';
import {randomSource} from './evolve-functional.mjs';
import {trainQuality,scoreStory} from './quality-model.mjs';
import {validateSemanticEmbeddings} from './semantic-quality-features.mjs';
import {validateLexicalEvidence,lexicalConfusions,scoreRecallDistinctiveness} from './lexical-fitness.mjs';
import {createSemanticDistinctivenessScorer} from './semantic-distinctiveness.mjs';
import {compareStories} from './cross-story-interference.mjs';
import {ARMS,ALL_GOALS,STABILITY_ARM,makePublicFixtures,selectFront} from './matched-fitness-search.mjs';
import {widthSelection,widthDeltas} from './width-balanced-fitness.mjs';
import {createLocalPruner} from './local-semantic-pruning.mjs';
import {decomposeMapping,aggregateMapping} from './encoding-stability.mjs';
import {mappingObservations,mappingFitness} from './mapping-fitness.mjs';
import {stabilityContrasts} from './stability-contrasts.mjs';
import {frontDiagnostics} from './stability-front-diagnostics.mjs';
const [input,local,qualified,out,artifact,expectedReportSha]=process.argv.slice(2);
assert.ok(input&&local&&qualified&&out&&artifact&&/^[a-f0-9]{64}$/.test(expectedReportSha??''),'Usage: audit-stability-fitness.mjs FROZEN LOCAL QUALIFIED OUT ARTIFACT REPORT_SHA256');
const hash=x=>createHash('sha256').update(x).digest('hex');
const checked=(p,h)=>{const b=readFileSync(p);assert.equal(hash(b),h,'Pinned input mismatch: '+p);return b;};
const ledger=JSON.parse(readFileSync(new URL('../../docs/research-paper/suffix-qualification-results-v1.json',import.meta.url)));
const old=JSON.parse(checked(join(local,'fitness-results','report.json'),'ff5adeeb462be376c2377b5f572c6728b9df9519b324c0ef3963d1975b892e07'));
const prefix=JSON.parse(checked(join(input,'minimized-mixed.genome.json'),old.source.frozenFileSha256['minimized-mixed.genome.json']));
const suffix=makeSuffixCandidate(prefix),baselines={prefix,suffix};
assert.equal(compileGenome(prefix).id,ledger.referenceId);assert.equal(compileGenome(suffix).id,ledger.candidateId);
const qualifiedGenome=JSON.parse(checked(join(qualified,ledger.candidateId+'.genome.json'),ledger.source.candidateFileSha256));
assert.equal(canonicalJSON(qualifiedGenome),canonicalJSON(suffix));
checked(join(qualified,'report.json'),ledger.source.reportSha256);
const paths={pronunciation:join(local,'fitness-evidence','pronunciation.json'),embeddings:join(local,'fitness-evidence','semantic-embeddings.json'),vocabulary:join(local,'fitness-evidence','vocabulary.txt')};
const lexical=validateLexicalEvidence(JSON.parse(checked(paths.pronunciation,old.source.evidenceSha256.pronunciation)));
const semantic=validateSemanticEmbeddings(JSON.parse(checked(paths.embeddings,old.source.evidenceSha256.embeddings)));
checked(paths.vocabulary,old.source.evidenceSha256.vocabulary);
const {model}=trainQuality(JSON.parse(checked(new URL('./quality-labels-v0.json',import.meta.url),old.source.labelsSha256)));
const localPruner=createLocalPruner(semantic),caps=old.source.caps;
const config={seeds:[0x4d463a01,0x4d463a02,0x4d463a03,0x4d463a04],generations:3,selectionPerSize:32,holdoutPerSize:64,layouts:['suffix'],policies:['local-random','local-semantic'],objectives:['quality','quality-stability'],retainIncumbent:true};
const fixtureSet=new Set();
for(const seed of config.seeds)for(const split of ['selection','holdout'])for(const x of makePublicFixtures(seed,split,split==='selection'?config.selectionPerSize:config.holdoutPerSize,hash)){assert.ok(!fixtureSet.has(x));fixtureSet.add(x);}
function isSubset(g,compact){
 // Preserve the entire executable program and resource topology. Only word
 // lists may rotate or shrink, and every retained word must be from its
 // original edge. This preserves the original clause language inclusion.
 const copy=structuredClone(g);
 if(copy.resources.sentences.length!==compact.resources.sentences.length)return false;
 for(let i=0;i<copy.resources.sentences.length;i++){
  const a=copy.resources.sentences[i].graph.nodes,b=compact.resources.sentences[i].graph.nodes;
  if(Object.keys(a).length!==Object.keys(b).length)return false;
  for(const [id,node] of Object.entries(a)){
   const source=b[id];if(!source||node.edges.length!==source.edges.length)return false;
   for(let j=0;j<node.edges.length;j++){
    const edge=node.edges[j],old=source.edges[j],allowed=new Set(old.words);
    if(!edge.words.length||new Set(edge.words).size!==edge.words.length||edge.words.some(w=>!allowed.has(w)))return false;
    edge.words=[...old.words];
   }
  }
 }
 return canonicalJSON(copy)===canonicalJSON(compact);
}

function score(genome,fixtures){
 const c=compileGenome(genome),risk=createSemanticDistinctivenessScorer(genome,semantic),confusions=lexicalConfusions(lexical,genome);
 const totals={coherent:0,recallDistinctiveness:0,semanticDistinctiveness:0,pronunciationCoverage:0,withinStoryNearPhoneFraction:0,crossClauseRepeatFraction:0,vocabularyHomophoneFraction:0,semanticTokenCoverage:0,alternativeCoverage:0,completeSlotCoverage:0,fixedSlotFraction:0,unparsedFraction:0};
 const texts=[],bySize=Object.fromEntries([32,33].map(n=>[n,{stories:0,...Object.fromEntries(Object.keys(totals).map(k=>[k,0]))}]));
 for(const x of fixtures){
  const res=c.run('encode',[x]).value;assert.equal(res.tag,'some');
  const back=c.run('decode',[res.value]).value;assert.equal(back.tag,'some');assert.equal(back.value,x);
  const q=scoreStory(model,res.value),p=scoreRecallDistinctiveness(lexical,res.value,confusions.confusable),s=risk.score(res.value);
  const row={coherent:q.coherent,...p,...s};
  const stratum=bySize[x.length/2];assert.ok(stratum);stratum.stories++;
  for(const k of Object.keys(totals)){assert.ok(Number.isFinite(row[k])&&row[k]>=0&&row[k]<=1);totals[k]+=row[k]/fixtures.length;stratum[k]+=row[k];}
  if(x.length===64)texts.push(res.value);
 }
 // Purely descriptive cross-story diagnostic; never used for selection.
 let pairs=0,wordPairs=0,nearPairs=0,exactPairs=0;
 for(let i=0;i<texts.length;i++)for(let j=i+1;j<texts.length;j++){
  const r=compareStories(texts[i],texts[j]);pairs++;
  wordPairs+=Number(r.sharedWordTypes>0);nearPairs+=Number(r.oneWordClausePairs>0);exactPairs+=Number(r.sharedClauseTypes>0);
 }
 for(const s of Object.values(bySize)){assert.ok(s.stories);for(const k of Object.keys(totals))s[k]/=s.stories;}
 return {...totals,stories:fixtures.length,overlap:{pairs,wordPairs,nearPairs,exactPairs},bySize};
}


const raw=checked(join(artifact,'report.json'),expectedReportSha),report=JSON.parse(raw);
assert.equal(report.schema,'BFL-stability-fitness/1');assert.deepEqual(report.config,config);
assert.deepEqual(report.source,{prefixId:ledger.referenceId,suffixId:ledger.candidateId,localReportSha256:'ff5adeeb462be376c2377b5f572c6728b9df9519b324c0ef3963d1975b892e07',qualificationReportSha256:ledger.source.reportSha256,evidenceSha256:old.source.evidenceSha256,labelsSha256:old.source.labelsSha256,caps});
assert.deepEqual(report.runs.map(r=>r.seed),config.seeds);
const incumbent=ledger.candidateId,armIds=config.policies.flatMap(p=>config.objectives.map(o=>p+'-'+o));
function nativeTexts(g,fixtures){const c=compileGenome(g);return fixtures.map(x=>{const r=c.run('encode',[x]).value;assert.equal(r.tag,'some');assert.deepEqual(c.run('decode',[r.value]).value,{tag:'some',value:x});return r.value;});}
const counts={qualified:0,duplicate:0,rejected:0},unique=new Set(),lockSha256={},genomeSha256={},verified=[],observationKeys=new Set();
let slots=0,uniqueEvaluations=0;
for(const run of report.runs){
 const selection=makePublicFixtures(run.seed,'selection',config.selectionPerSize,hash),holdout=makePublicFixtures(run.seed,'holdout',config.holdoutPerSize,hash);
 assert.equal(hash(JSON.stringify(selection)),run.selectionFixtureSha256);assert.equal(hash(JSON.stringify(holdout)),run.holdoutFixtureSha256);
 const lockRaw=readFileSync(join(artifact,'selection-'+run.seed+'.json'));lockSha256[run.seed]=hash(lockRaw);assert.deepEqual(JSON.parse(lockRaw),run.locked);
 assert.deepEqual(run.arms.map(a=>a.arm),armIds);
 const gateFixtures=[...new Set([...syntheticFixtures(0),...selection])],selectionReference=nativeTexts(suffix,selection);
 const cache=new Map(),genomes=new Map();
 function evaluate(g){
  const id=hash(canonicalJSON(g));if(cache.has(id))return cache.get(id);
  genomes.set(id,g);let result;
  // Repeat the original finite gate, not merely trust the reported status.
  try{
   assert.ok(isSubset(g,suffix),'Not a placement-specific frozen-language subset');
   const cert=verifyConstruction(g);assert.equal(cert.status,'construction-verified');assert.equal(cert.checksumBits,32);assert.deepEqual(cert.sizes.map(({size,maxWords})=>({size,maxWords})),caps);
   const v=validateCandidate(g,{fixtures:gateFixtures});assert.equal(v.status,'tested',v.reason);assert.equal(v.mutationAccepts,0);
   const selectionMapping=mappingObservations(selection,selectionReference,nativeTexts(g,selection));
   result={id,status:'qualified',rawSelection:score(g,selection),selectionMapping,selectionMappingFitness:mappingFitness(selectionMapping),validation:{tests:v.tests,mutations:v.mutations,mutationAccepts:v.mutationAccepts}};
  }catch(e){result={id,status:'rejected',reason:String(e.message).slice(0,240)};}
  cache.set(id,result);return result;
 }
 const baseline=evaluate(suffix);assert.equal(baseline.status,'qualified');assert.deepEqual(run.baselineRawSelection,{suffix:baseline.rawSelection});assert.equal(baseline.selectionMappingFitness.worstWidth,1);
 const arms=[];
 for(const policy of config.policies)for(const objective of config.objectives){
  const a=run.arms.find(x=>x.arm===policy+'-'+objective),goals=objective==='quality'?ALL_GOALS:STABILITY_ARM.goals;
  assert.equal(a.policy,policy);assert.equal(a.objective,objective);assert.equal(a.layout,'suffix');assert.equal(a.seed,run.seed);assert.deepEqual(a.goals,goals);
  assert.equal(a.history.length,config.generations);assert.equal(a.attempts.length,config.generations*2);
  const wrap=r=>({id:r.id,selection:{...widthSelection(r.rawSelection,baseline.rawSelection,'worst-width'),...(objective==='quality-stability'?{mappingStability:r.selectionMappingFitness.worstWidth}:{})}});
  const base=wrap(baseline),seen=new Set([incumbent]),rng=randomSource(run.seed);let front=[base];const attempts=[];
  for(let generation=1;generation<=config.generations;generation++){
   const pool=[...front,base];
   for(const operator of ['rotation','pruning']){
    const parent=front[rng(front.length)],g=genomes.get(parent.id);assert.ok(g);
    const proposed=operator==='rotation'?{genome:rotateWordRanks(g,rng),proposal:{status:'rank-rotation'}}:localPruner.propose(g,rng,policy);
    const result=evaluate(proposed.genome);let status=result.status;
    if(status==='qualified'){
     if(seen.has(result.id))status='duplicate';else{seen.add(result.id);pool.push(wrap(result));}
    }
    const attempt={generation,operator,parent:parent.id,id:result.id,status,reason:result.reason??null,proposal:proposed.proposal};
    assert.deepEqual(attempt,a.attempts[attempts.length]);attempts.push(attempt);counts[status]++;
   }
   front=selectFront(pool,goals);assert.deepEqual({generation,ids:front.map(x=>x.id)},a.history[generation-1]);
  }
  const ids=front.map(x=>x.id);assert.deepEqual(ids,a.finalists.map(f=>f.id));
  arms.push({arm:a.arm,seed:run.seed,ids});
  for(const f of a.finalists){
   const row=cache.get(f.id);assert.ok(row&&row.status==='qualified');assert.deepEqual(f.rawSelection,row.rawSelection);assert.deepEqual(f.selection,wrap(row).selection);
   assert.deepEqual(f.selectionMapping,row.selectionMapping);assert.deepEqual(f.selectionMappingFitness,row.selectionMappingFitness);assert.deepEqual(f.selectionDeltaByWidth,widthDeltas(row.rawSelection,baseline.rawSelection));
   assert.deepEqual(f.bounds,caps);assert.equal(f.checksumBits,32);assert.deepEqual(f.validation,row.validation);
  }
 }
 assert.deepEqual(arms,run.locked);assert.deepEqual([...cache.values()],run.selectionEvaluations);uniqueEvaluations+=cache.size;
 // Holdout computations follow reproduction of every selection lock.
 const baselineHoldout=score(suffix,holdout),holdoutReference=nativeTexts(suffix,holdout),held=new Map();
 assert.deepEqual(run.baselineHoldout,{suffix:baselineHoldout});
 for(const a of run.arms)for(const f of a.finalists){
  const g=genomes.get(f.id),bytes=readFileSync(join(artifact,f.id+'.genome.json'));
  assert.equal(canonicalJSON(JSON.parse(bytes)),canonicalJSON(g));assert.equal(hash(canonicalJSON(g)),f.id);
  genomeSha256[f.id]=hash(bytes);unique.add(f.id);slots++;
  if(!held.has(f.id)){
   const q=score(g,holdout),mapping=mappingObservations(holdout,holdoutReference,nativeTexts(g,holdout));
   held.set(f.id,{q,mapping});
  }
  const h=held.get(f.id);assert.deepEqual(f.holdout,h.q);assert.deepEqual(f.mapping,h.mapping);assert.deepEqual(f.holdoutMappingFitness,mappingFitness(h.mapping));assert.deepEqual(f.holdoutDeltaByWidth,widthDeltas(h.q,baselineHoldout));
  for(const o of h.mapping.observations)observationKeys.add(run.seed+':'+f.id+':'+o.bytes+':'+o.index);
 }
 verified.push({seed:run.seed,lockSha256:lockSha256[run.seed],evaluations:cache.size,locked:arms});
}
assert.equal(Object.values(counts).reduce((a,b)=>a+b,0),96);
const byArm=Object.fromEntries(armIds.map(id=>[id,Object.fromEntries([32,33].map(w=>[w,aggregateMapping(report.runs.map(r=>decomposeMapping(r.arms.find(a=>a.arm===id).finalists.map(f=>({id:f.id,...f.mapping})),incumbent,w)))]))]));
const contrasts=stabilityContrasts(report.runs,config.policies,incumbent);assert.deepEqual(byArm,report.byArm);assert.deepEqual(contrasts,report.contrasts);
const diagnostics=frontDiagnostics(report.runs,config.policies,incumbent);
const audit={schema:'BFL-stability-fitness-audit/1',reportSha256:hash(raw),lockSha256,genomeSha256,counts,slots,uniqueFinalists:unique.size,uniqueSeedEvaluations:uniqueEvaluations,uniqueHeldoutObservations:observationKeys.size,verified,byArm,contrasts,diagnostics,limitations:'Reproduces the finite gates, proposal draws, scores, fronts and original held-out encodings. Shared scoring implementation, not independent scientific validation. Conditional contrasts exclude empty novel fronts; transfer is descriptive. No new selection or promotion.'};
const measured=JSON.parse(readFileSync(new URL('../../docs/research-paper/stability-fitness-results-v1.json',import.meta.url)));
if(measured.source.reportSha256===audit.reportSha256){
 assert.deepEqual(audit.lockSha256,measured.lockSha256);assert.deepEqual(audit.genomeSha256,measured.genomeSha256);
 const novelKeys=new Set();
 for(const r of report.runs)for(const arm of r.arms)for(const f of arm.finalists)if(f.id!==incumbent)for(const o of f.mapping.observations){assert.equal(o.exact,false);novelKeys.add(r.seed+':'+f.id+':'+o.bytes+':'+o.index);}
 assert.deepEqual({...audit.counts,slots:audit.slots,uniqueFinalists:audit.uniqueFinalists,uniqueSeedEvaluations:audit.uniqueSeedEvaluations,uniqueHeldoutObservations:audit.uniqueHeldoutObservations,novelObservations:novelKeys.size},measured.counts);
 const close=(x,y)=>assert.ok(Math.abs(x-y)<1e-12);
 for(const p of measured.policies){
  const d=audit.diagnostics[p.id];
  for(const k of ['divergentSeeds','identicalFinalFrontSeeds','commonNovelSeedCount'])assert.equal(d[k],p[k]);
  assert.deepEqual(d.pairs.map(x=>x.firstDivergenceGeneration),p.firstDivergence);close(d.pairedNovelTransferDifference,p.pairedNovelTransferDifference);
  for(const row of p.widths){
   const width=row.bits/8;
   for(const [i,objective] of ['quality','quality-stability'].entries()){
    const v=audit.byArm[p.id+'-'+objective][width];assert.equal(v.nonIncumbentSlots,p.slots[i]);close(v.all.meanNormalizedDistance,row.all[i]);close(v.nonIncumbent.meanNormalizedDistance,row.novel[i]);
   }
   for(const [i,k] of measured.columns.entries())close(audit.contrasts[p.id][width].qualityDelta[k],row.qualityDelta[i]);
  }
 }
}
mkdirSync(out,{recursive:true});writeFileSync(join(out,'audit.json'),JSON.stringify(audit,null,2)+'\n',{flag:'wx'});
console.log(JSON.stringify({counts,slots,uniqueFinalists:unique.size,diagnostics,contrasts},null,2));
