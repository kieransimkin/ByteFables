// Controlled, one-step operator comparison; no evolutionary selection.
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {readFileSync,mkdirSync,writeFileSync} from 'node:fs';
import {join} from 'node:path';
import {canonicalJSON} from './functional-ir.mjs';
import {compileGenome,validateCandidate,syntheticFixtures,SIZES} from './functional-genome.mjs';
import {verifyConstruction} from './functional-certificate.mjs';
import {makeSuffixCandidate} from './suffix-candidate.mjs';
import {rotateWordRanks} from './constructive-search.mjs';
import {randomSource} from './evolve-functional.mjs';
import {trainQuality,scoreStory} from './quality-model.mjs';
import {validateSemanticEmbeddings} from './semantic-quality-features.mjs';
import {validateLexicalEvidence,lexicalConfusions,scoreRecallDistinctiveness} from './lexical-fitness.mjs';
import {createSemanticDistinctivenessScorer} from './semantic-distinctiveness.mjs';
import {compareStories} from './cross-story-interference.mjs';
import {makePublicFixtures} from './matched-fitness-search.mjs';
import {widthDeltas} from './width-balanced-fitness.mjs';
import {mappingObservations,mappingFitness} from './mapping-fitness.mjs';
import {RANK_OPERATORS,transposeWordRanks,describeRankEdit} from './sparse-rank-operators.mjs';
import {MODES,nativeAllocationSummary} from './native-allocation-summary.mjs';
import {makePayloadBlockCandidate} from './payload-block-candidate.mjs';
import {descendantConfig,verifyDescendantFixtureDisjointness} from './descendant-experiment-config.mjs';
const [input,local,qualified,blocks,out,expectedBlocksSha]=process.argv.slice(2);
assert.ok(input&&local&&qualified&&blocks&&out&&/^[a-f0-9]{64}$/.test(expectedBlocksSha??''),'Usage: pilot-native-allocation-panel.mjs FROZEN LOCAL QUALIFIED BLOCKS OUT BLOCKS_REPORT_SHA256');
const hash=x=>createHash('sha256').update(x).digest('hex');
const checked=(p,h)=>{const b=readFileSync(p);assert.equal(hash(b),h,'Pinned input mismatch: '+p);return b;};
const ledger=JSON.parse(readFileSync(new URL('../../docs/research-paper/suffix-qualification-results-v1.json',import.meta.url)));
const old=JSON.parse(checked(join(local,'fitness-results','report.json'),'ff5adeeb462be376c2377b5f572c6728b9df9519b324c0ef3963d1975b892e07'));
const prefix=JSON.parse(checked(join(input,'minimized-mixed.genome.json'),old.source.frozenFileSha256['minimized-mixed.genome.json']));
const suffix=makeSuffixCandidate(prefix);
assert.equal(compileGenome(prefix).id,ledger.referenceId);assert.equal(compileGenome(suffix).id,ledger.candidateId);
const qualifiedGenome=JSON.parse(checked(join(qualified,ledger.candidateId+'.genome.json'),ledger.source.candidateFileSha256));
assert.equal(canonicalJSON(qualifiedGenome),canonicalJSON(suffix));
checked(join(qualified,'report.json'),ledger.source.reportSha256);
const paths={pronunciation:join(local,'fitness-evidence','pronunciation.json'),embeddings:join(local,'fitness-evidence','semantic-embeddings.json'),vocabulary:join(local,'fitness-evidence','vocabulary.txt')};
const lexical=validateLexicalEvidence(JSON.parse(checked(paths.pronunciation,old.source.evidenceSha256.pronunciation)));
const semantic=validateSemanticEmbeddings(JSON.parse(checked(paths.embeddings,old.source.evidenceSha256.embeddings)));
checked(paths.vocabulary,old.source.evidenceSha256.vocabulary);
const {model}=trainQuality(JSON.parse(checked(new URL('./quality-labels-v0.json',import.meta.url),old.source.labelsSha256)));
const caps=old.source.caps;
const blockReport=JSON.parse(checked(join(blocks,'report.json'),expectedBlocksSha));
assert.equal(blockReport.schema,'BFL-native-payload-block-qualification/1');
assert.deepEqual(JSON.parse(readFileSync(join(blocks,'lock.json'))),blockReport.lock);
assert.equal(blockReport.lock.referenceId,ledger.candidateId);
assert.equal(blockReport.lock.referenceFileSha256,ledger.source.candidateFileSha256);
const qualificationFixtures=[...syntheticFixtures(0),...SIZES.flatMap(size=>Array.from({length:16},(_,i)=>Array.from({length:Math.ceil(size/32)},(_,j)=>hash('BFL-native-payload-block-qualification/1:'+size+':'+i+':'+j)).join('').slice(0,2*size)))];
assert.equal(hash(JSON.stringify(qualificationFixtures)),blockReport.lock.fixtureSha256);
assert.deepEqual(blockReport.models.map(m=>m.mode),MODES);
assert.deepEqual(blockReport.lock.models,blockReport.models.map(({mode,id})=>({mode,id})));
const references=MODES.map((mode,i)=>{
 const row=blockReport.models[i],g=mode==='native-spread'?suffix:makePayloadBlockCandidate(suffix,mode),id=hash(canonicalJSON(g));
 assert.equal(row.id,id);assert.deepEqual(JSON.parse(readFileSync(join(blocks,id+'.genome.json'))),g);
 assert.deepEqual(verifyConstruction(g),row.certificate);assert.equal(row.certificate.status,'construction-verified');assert.equal(row.certificate.checksumBits,32);
 assert.deepEqual(row.certificate.sizes.map(({size,maxWords})=>({size,maxWords})),caps);
 assert.equal(row.validation.status,'tested');assert.equal(row.validation.tests,76);assert.equal(row.validation.mutationAccepts,0);
 for(const size of SIZES){const x=row.strata[size];assert.equal(x.fixtures,19);for(const [kind,n] of [['checksum-bit',32],['payload-bit',4]])assert.deepEqual(x.corruption[kind],{attempted:19*n,rejected:19*n,accepted:0});}
 return {mode,id,genome:g};
});
assert.equal(new Set(references.map(r=>r.id)).size,MODES.length);
assert.equal(blockReport.cross.length,6);
for(const a of MODES)for(const b of MODES.filter(m=>m!==a)){
 const rows=blockReport.cross.filter(x=>x.from===a&&x.to===b);assert.equal(rows.length,1);
 for(const size of SIZES)assert.deepEqual(rows[0].byWidth[size],{attempted:19,rejected:19,samePayload:0,differentPayload:0});
}
const config={seeds:Array.from({length:16},(_,i)=>0x4d463f01+i),modes:[...MODES],operators:[...RANK_OPERATORS],gatePerSize:32,assessmentPerSize:64,rngDomain:'BFL-native-allocation-panel/1'};
const rngSeedFor=seed=>Number.parseInt(hash(config.rngDomain+':'+seed+':rng').slice(0,8),16);
assert.equal(new Set(config.seeds.map(rngSeedFor)).size,config.seeds.length);
assert.equal(verifyDescendantFixtureDisjointness(hash),2304);
const seenFixtures=new Set();
for(const profile of ['initial','replication'])for(const seed of descendantConfig(profile).seeds)for(const split of ['selection','holdout'])for(const x of makePublicFixtures(seed,split,split==='selection'?32:64,hash))seenFixtures.add(x);
for(const seed of Array.from({length:16},(_,i)=>0x4d463d01+i))for(const split of ['selection','holdout'])for(const x of makePublicFixtures(seed,split,split==='selection'?32:64,hash)){assert.ok(!seenFixtures.has(x));seenFixtures.add(x);}
assert.equal(seenFixtures.size,5376);
for(const seed of Array.from({length:16},(_,i)=>0x4d463e01+i))for(const split of ['selection','holdout'])for(const x of makePublicFixtures(seed,split,split==='selection'?32:64,hash)){assert.ok(!seenFixtures.has(x));seenFixtures.add(x);}
assert.equal(seenFixtures.size,8448);
for(const x of qualificationFixtures.filter(x=>!syntheticFixtures(0).includes(x))){assert.ok(!seenFixtures.has(x));seenFixtures.add(x);}
assert.equal(seenFixtures.size,8512);
for(const seed of config.seeds)for(const split of ['selection','holdout'])for(const x of makePublicFixtures(seed,split,split==='selection'?32:64,hash)){assert.ok(!seenFixtures.has(x));seenFixtures.add(x);}
assert.equal(seenFixtures.size,11584);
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


mkdirSync(out,{recursive:true});
const runs=[],stored=new Set();
function store(id,g){
 if(stored.has(id))return;stored.add(id);
 assert.equal(hash(canonicalJSON(g)),id);
 writeFileSync(join(out,id+'.genome.json'),JSON.stringify(g,null,2)+'\n',{flag:'wx'});
}
function texts(g,fixtures){
 const codec=compileGenome(g);
 return fixtures.map(x=>{const r=codec.run('encode',[x]).value;assert.equal(r.tag,'some');assert.deepEqual(codec.run('decode',[r.value]).value,{tag:'some',value:x});return r.value;});
}
function qualify(g,fixtures){
 const c=verifyConstruction(g);assert.equal(c.status,'construction-verified');assert.equal(c.checksumBits,32);
 assert.deepEqual(c.sizes.map(({size,maxWords})=>({size,maxWords})),caps);
 const v=validateCandidate(g,{fixtures});assert.equal(v.status,'tested',v.reason);assert.equal(v.tests,fixtures.length);assert.equal(v.mutationAccepts,0);
 return {certificate:c,validation:{tests:v.tests,mutations:v.mutations,mutationAccepts:v.mutationAccepts}};
}

for(const r of references)store(r.id,r.genome);
for(const seed of config.seeds){
 const gate=makePublicFixtures(seed,'selection',32,hash),assessment=makePublicFixtures(seed,'holdout',64,hash),gateFixtures=[...new Set([...syntheticFixtures(0),...gate])];
 const panels=references.map(ref=>{
  const baselineGate=qualify(ref.genome,gateFixtures),cache=new Map(),candidates=[];
  for(const operator of RANK_OPERATORS){
   const rng=randomSource(rngSeedFor(seed));
   const genome=operator==='rotation'?rotateWordRanks(ref.genome,rng):transposeWordRanks(ref.genome,rng);
   const id=hash(canonicalJSON(genome)),edit=describeRankEdit(ref.genome,genome,operator);
   assert.equal(hash(canonicalJSON(ref.genome)),ref.id);assert.equal(id===ref.id,edit===null);
   let result;
   if(!edit)result={status:'no-op',reason:'No changed edge'};
   else if(cache.has(id))result=cache.get(id);
   else {
    try{result={status:'qualified',...qualify(genome,gateFixtures)};}
    catch(err){result={status:'rejected',reason:String(err.message).slice(0,240)};}
    cache.set(id,result);
   }
   store(id,genome);candidates.push({operator,id,edit,genome,...result});
  }
  const edits=candidates.filter(x=>x.edit).map(x=>x.edit);
  for(const e of edits)for(const k of ['sentence','node','index','wordsBefore'])assert.equal(e[k],edits[0][k]);
  const locked=candidates.map(({operator,id,edit,status,reason})=>({operator,id,edit,status,...(reason?{reason}:{}),sharedIdentity:candidates.filter(c=>c.id===id).length>1}));
  return {ref,baselineGate,candidates,locked};
 });
 // The resources, actual edit and qualification opportunities must match across layouts.
 for(const panel of panels)for(const [i,c] of panel.candidates.entries()){
  assert.deepEqual(c.edit,panels[0].candidates[i].edit);
  assert.equal(canonicalJSON(c.genome.resources),canonicalJSON(panels[0].candidates[i].genome.resources));
 }
 const lock=panels.map(p=>({mode:p.ref.mode,referenceId:p.ref.id,attempts:p.locked}));
 const lockPath=join(out,'proposals-'+seed+'.json');
 writeFileSync(lockPath,JSON.stringify(lock,null,2)+'\n',{flag:'wx'});
 // Assess only after all three allocations' proposal locks have been written.
 const modes=panels.map(({ref,baselineGate,candidates,locked})=>{
  const baseline=score(ref.genome,assessment),reference=texts(ref.genome,assessment),held=new Map();
  const attempts=candidates.map((c,i)=>{
   const row=locked[i];if(c.status!=='qualified')return row;
   if(!held.has(c.id)){
    const quality=score(c.genome,assessment),mapping=mappingObservations(assessment,reference,texts(c.genome,assessment));
    held.set(c.id,{quality,mapping,qualityDeltaByWidth:widthDeltas(quality,baseline),mappingFitness:mappingFitness(mapping)});
   }
   return {...row,certificate:c.certificate,validation:c.validation,...held.get(c.id)};
  });
  return {mode:ref.mode,referenceId:ref.id,baselineGate,baseline,attempts};
 });
 runs.push({seed,rngSeed:rngSeedFor(seed),gateFixtureSha256:hash(JSON.stringify(gate)),assessmentFixtureSha256:hash(JSON.stringify(assessment)),lockSha256:hash(readFileSync(lockPath)),modes});
 console.log('Completed matched native allocation seed '+seed);
}
const report={schema:'BFL-native-allocation-panel/1',config,source:{references:references.map(({mode,id})=>({mode,id})),suffixQualificationReportSha256:ledger.source.reportSha256,blockQualificationReportSha256:expectedBlocksSha,localReportSha256:hash(readFileSync(join(local,'fitness-results','report.json'))),evidenceSha256:old.source.evidenceSha256,labelsSha256:old.source.labelsSha256,caps},runs,...nativeAllocationSummary(runs),limitations:'Fresh matched native allocation panel: identical resources and edits, distinct native programs and genome-bound tags. Conditional paired seed-level effects, no evolutionary selection or independent human-memory, compatibility or promotion claim.'};
writeFileSync(join(out,'report.json'),JSON.stringify(report,null,2)+'\n',{flag:'wx'});
console.log(JSON.stringify({baselineQuality:report.baselineQuality,byMode:report.byMode},null,2));
