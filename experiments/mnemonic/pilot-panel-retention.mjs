// Select actual native stories on development only; locked independent assessment.
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {readFileSync,mkdirSync,writeFileSync} from 'node:fs';
import {join} from 'node:path';
import {canonicalJSON} from './functional-ir.mjs';
import {compileGenome,validateCandidate,syntheticFixtures,SIZES} from './functional-genome.mjs';
import {verifyConstruction} from './functional-certificate.mjs';
import {randomSource} from './evolve-functional.mjs';
import {trainQuality,scoreStory} from './quality-model.mjs';
import {validateSemanticEmbeddings} from './semantic-quality-features.mjs';
import {validateLexicalEvidence,lexicalConfusions,scoreRecallDistinctiveness} from './lexical-fitness.mjs';
import {createSemanticDistinctivenessScorer} from './semantic-distinctiveness.mjs';
import {compareStories} from './cross-story-interference.mjs';
import {makePublicFixtures} from './matched-fitness-search.mjs';
import {widthDeltas} from './width-balanced-fitness.mjs';
import {createSemanticExchanger,describeExchange} from './semantic-exchange.mjs';
import {storySelectionConfig,storyFixtures} from './story-selection.mjs';
import {ARMS,PANELS,REFERENCE,config as panelConfig,fixtures as panelFixtures,selectArms,summary} from './panel-retention.mjs';
import {mappingObservations,mappingFitness} from './mapping-fitness.mjs';
import {addAllocationFixtures} from './native-allocation-config.mjs';
import {longConfig,longFixtures} from './native-long-width.mjs';
import {descendantConfig,verifyDescendantFixtureDisjointness} from './descendant-experiment-config.mjs';
const [local,qualified,out]=process.argv.slice(2);
assert.ok(local&&qualified&&out,'Usage: pilot-panel-retention.mjs LOCAL BLOCK_QUALIFICATION OUT');
const hash=x=>createHash('sha256').update(x).digest('hex');
const checked=(p,h)=>{const b=readFileSync(p);assert.equal(hash(b),h,'Pinned input mismatch: '+p);return b;};
const ledger=JSON.parse(readFileSync(new URL('../../docs/research-paper/native-payload-block-qualification-results-v1.json',import.meta.url)));
const old=JSON.parse(checked(join(local,'fitness-results','report.json'),'ff5adeeb462be376c2377b5f572c6728b9df9519b324c0ef3963d1975b892e07'));
const refModel=ledger.models.find(m=>m.mode==='payload-block-spread');assert.ok(refModel);
const block=JSON.parse(checked(join(qualified,refModel.id+'.genome.json'),refModel.fileSha256));
assert.equal(compileGenome(block).id,refModel.id);
checked(join(qualified,'report.json'),ledger.source.reportSha256);
checked(join(qualified,'lock.json'),ledger.source.lockSha256);
const referenceCertificate=verifyConstruction(block);
assert.equal(referenceCertificate.status,'construction-verified');assert.equal(referenceCertificate.checksumBits,32);
assert.equal(referenceCertificate.scheme,'mixed-width-distinct-permutation+payload-block-spread');
const paths={pronunciation:join(local,'fitness-evidence','pronunciation.json'),embeddings:join(local,'fitness-evidence','semantic-embeddings.json'),vocabulary:join(local,'fitness-evidence','vocabulary.txt')};
const lexical=validateLexicalEvidence(JSON.parse(checked(paths.pronunciation,old.source.evidenceSha256.pronunciation)));
const semantic=validateSemanticEmbeddings(JSON.parse(checked(paths.embeddings,old.source.evidenceSha256.embeddings)));
checked(paths.vocabulary,old.source.evidenceSha256.vocabulary);
const {model}=trainQuality(JSON.parse(checked(new URL('./quality-labels-v0.json',import.meta.url),old.source.labelsSha256)));
const exchanger=createSemanticExchanger(block,semantic),caps=old.source.caps;
assert.deepEqual(referenceCertificate.sizes.map(({size,maxWords})=>({size,maxWords})),caps);
const config=panelConfig();
const rngSeedFor=seed=>Number.parseInt(hash(config.rngDomain+':'+seed+':rng').slice(0,8),16);
assert.equal(new Set(config.seeds.map(rngSeedFor)).size,config.seeds.length);
assert.equal(verifyDescendantFixtureDisjointness(hash),2304);
const seenFixtures=new Set();
for(const profile of ['initial','replication'])for(const seed of descendantConfig(profile).seeds)for(const split of ['selection','holdout'])for(const x of makePublicFixtures(seed,split,split==='selection'?32:64,hash))seenFixtures.add(x);
for(const start of [0x4d463d01,0x4d463e01])for(const seed of Array.from({length:16},(_,i)=>start+i))for(const split of ['selection','holdout'])for(const x of makePublicFixtures(seed,split,split==='selection'?32:64,hash)){assert.ok(!seenFixtures.has(x));seenFixtures.add(x);}
assert.equal(seenFixtures.size,8448);
const qualificationFixtures=[...syntheticFixtures(0),...SIZES.flatMap(size=>Array.from({length:16},(_,i)=>Array.from({length:Math.ceil(size/32)},(_,j)=>hash('BFL-native-payload-block-qualification/1:'+size+':'+i+':'+j)).join('').slice(0,2*size)))];
assert.equal(hash(JSON.stringify(qualificationFixtures)),ledger.fixtureSha256);
for(const x of qualificationFixtures.filter(x=>!syntheticFixtures(0).includes(x))){assert.ok(!seenFixtures.has(x));seenFixtures.add(x);}
assert.equal(addAllocationFixtures(seenFixtures,'initial',hash),11584);
assert.equal(addAllocationFixtures(seenFixtures,'replication',hash),14656);
for(const seed of longConfig().seeds)for(const split of ['gate','assessment'])for(const x of longFixtures(seed,split,split==='gate'?8:16,hash)){assert.ok(!seenFixtures.has(x));seenFixtures.add(x);}
assert.equal(seenFixtures.size,15040);
for(const seed of Array.from({length:16},(_,i)=>0x4d464201+i))for(const split of ['selection','holdout'])for(const x of makePublicFixtures(seed,split,split==='selection'?32:64,hash)){assert.ok(!seenFixtures.has(x));seenFixtures.add(x);}
assert.equal(seenFixtures.size,18112);
const historical=storySelectionConfig();
for(const seed of historical.seeds)for(const [split,n] of [['gate',historical.gatePerSize],['development',historical.developmentPerSize],['assessment',historical.assessmentPerSize]])for(const x of storyFixtures(seed,split,n,hash)){assert.ok(!seenFixtures.has(x));seenFixtures.add(x);}
assert.equal(seenFixtures.size,19520);
for(const seed of config.seeds)for(const [split,n] of [['gate',config.gatePerSize],...PANELS.map(p=>[p,config.developmentPerSize]),['assessment',config.assessmentPerSize]])for(const x of panelFixtures(seed,split,n,hash)){assert.ok(!seenFixtures.has(x));seenFixtures.add(x);}
assert.equal(seenFixtures.size,20928);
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
const referenceId=refModel.id,runs=[],stored=new Set();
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
 assert.equal(c.scheme,referenceCertificate.scheme);
 assert.deepEqual(c.sizes.map(x=>x.capacity),referenceCertificate.sizes.map(x=>x.capacity));
 const v=validateCandidate(g,{fixtures});assert.equal(v.status,'tested',v.reason);assert.equal(v.tests,fixtures.length);assert.equal(v.mutationAccepts,0);
 return {certificate:c,validation:{tests:v.tests,mutations:v.mutations,mutationAccepts:v.mutationAccepts}};
}
function developmentScores(g,fixtures,encoded){
 const risk=createSemanticDistinctivenessScorer(g,semantic),sums={32:0,33:0},counts={32:0,33:0};
 for(const [i,x] of fixtures.entries()){
  const w=x.length/2,q=risk.score(encoded[i]).semanticDistinctiveness;
  assert.ok(Number.isFinite(q)&&q>=0&&q<=1);sums[w]+=q;counts[w]++;
 }
 return Object.fromEntries([32,33].map(w=>{assert.equal(counts[w],config.developmentPerSize);return [w,sums[w]/counts[w]];}));
}
store(referenceId,block);
for(const seed of config.seeds){
 const gate=panelFixtures(seed,'gate',config.gatePerSize,hash),development=Object.fromEntries(PANELS.map(p=>[p,panelFixtures(seed,p,config.developmentPerSize,hash)])),assessment=panelFixtures(seed,'assessment',config.assessmentPerSize,hash);
 const gateFixtures=[...syntheticFixtures(0),...gate];assert.equal(gateFixtures.length,28);
 const baselineGate=qualify(block,gateFixtures),cache=new Map(),pool=[];
 const baselineDevelopmentTexts=Object.fromEntries(PANELS.map(p=>[p,texts(block,development[p])])),baselineDevelopment=Object.fromEntries(PANELS.map(p=>[p,developmentScores(block,development[p],baselineDevelopmentTexts[p])]));
 const referenceDevelopment={panels:Object.fromEntries(PANELS.map(p=>[p,{semantic:baselineDevelopment[p],semanticDelta:{32:0,33:0},distance:{32:0,33:0},mapping:mappingObservations(development[p],baselineDevelopmentTexts[p],baselineDevelopmentTexts[p])}]))};
 const {proposal}=exchanger.propose(randomSource(rngSeedFor(seed)),'random-exchange');
 assert.equal(proposal.status,'proposed');assert.equal(proposal.samples.length,config.poolSize);
 for(const [index,sample] of proposal.samples.entries()){
  const genome=exchanger.candidateAt(proposal,index),id=hash(canonicalJSON(genome)),edit=describeExchange(block,genome);
  assert.ok(edit&&id!==referenceId);assert.equal(edit.changedRanks,2);
  assert.equal(hash(canonicalJSON(block)),referenceId);
  assert.deepEqual(edit.edges.map(e=>e.before),[sample.x,sample.y]);
  let result=cache.get(id);
  if(!result){
   let qualified;
   try{qualified=qualify(genome,gateFixtures);}
   catch(err){result={status:'rejected',reason:String(err.message).slice(0,240)};}
   if(qualified){
    const panels=Object.fromEntries(PANELS.map(p=>{
     const encoded=texts(genome,development[p]),q=developmentScores(genome,development[p],encoded);
     const mapping=mappingObservations(development[p],baselineDevelopmentTexts[p],encoded);
     return [p,{semantic:q,semanticDelta:Object.fromEntries([32,33].map(w=>[w,q[w]-baselineDevelopment[p][w]])),distance:Object.fromEntries([32,33].map(w=>[w,mapping.byWidth[w].meanNormalizedDistance])),mapping}];
    }));
    result={status:'qualified',...qualified,development:{panels}};
   }
   cache.set(id,result);
  }
  store(id,genome);pool.push({index,id,edit,localGain:sample.gain,...result,genome});
 }
 const records=pool.map(({genome,...row})=>row);
 const selectionSeed=Number.parseInt(hash(config.rngDomain+':'+seed+':selection-rng').slice(0,8),16);
 const chosen=selectArms(records,randomSource(selectionSeed));
 const selected=ARMS.map(arm=>chosen[arm]===null?{arm,index:null,id:null,status:'missing'}:chosen[arm]===REFERENCE?{arm,index:REFERENCE,id:referenceId,status:'qualified'}:{arm,index:chosen[arm],id:pool[chosen[arm]].id,status:'qualified'});
 const lock={seed,proposal,baselineGate,baselineDevelopment,referenceDevelopment,pool:records,chosen,selected};
 const lockPath=join(out,'proposals-'+seed+'.json');
 writeFileSync(lockPath,JSON.stringify(lock,null,2)+'\n',{flag:'wx'});
 // No assessment encoding or scoring before the entire seed's pool and
 // all four selections have been locked. Never feed holdout back to selection.
 const baseline=score(block,assessment),reference=texts(block,assessment),held=new Map();
 const attempts=selected.map(row=>{
  if(row.status==='missing')return row;
  const c=row.index===REFERENCE?{id:referenceId,genome:block,development:referenceDevelopment}:pool[row.index];assert.equal(c.id,row.id);
  if(!held.has(c.id)){
   const quality=row.index===REFERENCE?baseline:score(c.genome,assessment),mapping=mappingObservations(assessment,reference,row.index===REFERENCE?reference:texts(c.genome,assessment));
   held.set(c.id,{quality,mapping,qualityDeltaByWidth:widthDeltas(quality,baseline),mappingFitness:mappingFitness(mapping)});
  }
  return {...row,development:c.development,sharedIdentity:selected.filter(x=>x.id===c.id).length>1,...held.get(c.id)};
 });
 runs.push({seed,rngSeed:rngSeedFor(seed),selectionSeed,gateFixtureSha256:hash(JSON.stringify(gate)),developmentFixtureSha256:Object.fromEntries(PANELS.map(p=>[p,hash(JSON.stringify(development[p]))])),assessmentFixtureSha256:hash(JSON.stringify(assessment)),lockSha256:hash(readFileSync(lockPath)),poolCounts:{slots:pool.length,distinct:cache.size,qualified:pool.filter(c=>c.status==='qualified').length,rejected:pool.filter(c=>c.status==='rejected').length},baseline,attempts});
 console.log('Completed independent-panel retention seed '+seed);
}
const report={schema:'BFL-panel-retention/1',config,source:{referenceId,referenceFileSha256:refModel.fileSha256,qualificationReportSha256:ledger.source.reportSha256,localReportSha256:hash(readFileSync(join(local,'fitness-results','report.json'))),evidenceSha256:old.source.evidenceSha256,labelsSha256:old.source.labelsSha256,caps,eligiblePairs:exchanger.eligiblePairs},runs,...summary(runs),limitations:'Equal proposal pools and native gates; two disjoint equal development panels share the original total budget. Compare random, pooled worst-width, worst panel-width and strict positive worst panel-width with reference retention. Retained references are real zero-delta outcomes, not missing. Holdout scored only after each seed lock; no promotion, human recall or compatibility claim.'};
writeFileSync(join(out,'report.json'),JSON.stringify(report,null,2)+'\n',{flag:'wx'});
console.log(JSON.stringify(report.byArm,null,2));
