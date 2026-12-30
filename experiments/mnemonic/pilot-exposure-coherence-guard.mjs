// Lock matched coordinated exchanges before independent native assessment.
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
import {createSemanticDistinctivenessWorkspace} from './semantic-distinctiveness.mjs';
import {compareStories} from './cross-story-interference.mjs';
import {makePublicFixtures} from './matched-fitness-search.mjs';
import {widthDeltas} from './width-balanced-fitness.mjs';
import {SEEDS as PRIOR_SEEDS,fixtures as priorFixtures,createBatchExchanger} from './coordinated-exchange.mjs';
import {SEEDS as STORY_SEEDS,DEV as STORY_DEV,ASSESS as STORY_ASSESS,fixtures as storyPilotFixtures,widthSummary} from './coordinated-story-selection.mjs';
import {PANELS as TRANSFER_PANELS,fixtures as transferFixtures} from './coordinated-full-pool-transfer.mjs';
import {SEEDS as HIERARCHY_SEEDS,DEV as HIERARCHY_DEV,ASSESS as HIERARCHY_ASSESS,fixtures as hierarchyFixtures} from './hierarchical-coordinated-selection.mjs';
import {SEEDS as BUDGET_SEEDS,DEV as BUDGET_DEV,ASSESS as BUDGET_ASSESS,fixtures as budgetFixtures} from './exposure-budget-selection.mjs';
import {DOMAIN,SEEDS,STRENGTH,ARMS,WIDTHS,DEV,ASSESS,POOL,fixtures,select,decisionInputs,coherenceSummary,summarize} from './exposure-coherence-guard.mjs';
import {verifyPlannedExposure} from './verify-exposure-budget-receipts.mjs';
import {rankProbe,nativeProbe,PANELS as SHARED_PANELS,fixtures as sharedFixtures} from './shared-rank-fitness.mjs';
import {PANELS as FULL_PANELS,fixtures as fullFixtures} from './full-pool-transfer.mjs';
import {PANELS as CONTEXT_PANELS,fixtures as contextFixtures} from './semantic-context-decomposition.mjs';
import {fixtures as exposureFixtures,clauseResources,traceStory,observedExposure} from './mutation-exposure.mjs';
import {compareEncodings} from './encoding-stability.mjs';
import {storySelectionConfig,storyFixtures} from './story-selection.mjs';
import {config as panelConfig,fixtures as panelFixtures,PANELS as OLD_PANELS} from './panel-retention.mjs';
import {mappingObservations,mappingFitness} from './mapping-fitness.mjs';
import {addAllocationFixtures} from './native-allocation-config.mjs';
import {longConfig,longFixtures} from './native-long-width.mjs';
import {descendantConfig,verifyDescendantFixtureDisjointness} from './descendant-experiment-config.mjs';
const [local,qualified,out,seedText]=process.argv.slice(2);
const selectedSeed=Number(seedText);assert.ok(SEEDS.includes(selectedSeed));
assert.ok(local&&qualified&&out,'Usage: pilot-exposure-coherence-guard.mjs LOCAL BLOCK_QUALIFICATION OUT SEED');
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
const config=panelConfig();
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
for(const seed of config.seeds)for(const [split,n] of [['gate',config.gatePerSize],...OLD_PANELS.map(p=>[p,config.developmentPerSize]),['assessment',config.assessmentPerSize]])for(const x of panelFixtures(seed,split,n,hash)){assert.ok(!seenFixtures.has(x));seenFixtures.add(x);}
assert.equal(seenFixtures.size,20928);

for(const p of FULL_PANELS)for(const x of fullFixtures(p,hash)){assert.ok(!seenFixtures.has(x));seenFixtures.add(x);}
assert.equal(seenFixtures.size,21056);
for(const p of CONTEXT_PANELS)for(const x of contextFixtures(p,hash)){assert.ok(!seenFixtures.has(x));seenFixtures.add(x);}
assert.equal(seenFixtures.size,21120);
const fresh=Object.fromEntries(SHARED_PANELS.map(p=>[p,sharedFixtures(p,hash)]));
for(const xs of Object.values(fresh))for(const x of xs){assert.ok(!seenFixtures.has(x));seenFixtures.add(x);}
assert.equal(seenFixtures.size,21248);
const additional=exposureFixtures(hash);for(const x of additional){assert.ok(!seenFixtures.has(x));seenFixtures.add(x);}
assert.equal(seenFixtures.size,22272);
const exchanger=createBatchExchanger(block,semantic),caps=old.source.caps,resources=clauseResources(block);
assert.deepEqual(referenceCertificate.sizes.map(({size,maxWords})=>({size,maxWords})),caps);
for(const seed of PRIOR_SEEDS)for(const [split,n] of [['gate',8],['assessment',64]])for(const x of priorFixtures(seed,split,n,hash)){assert.ok(!seenFixtures.has(x));seenFixtures.add(x);}
assert.equal(seenFixtures.size,23424);
for(const seed of STORY_SEEDS)for(const [split,n] of [['gate',8],['development',STORY_DEV],['assessment',STORY_ASSESS]])for(const x of storyPilotFixtures(seed,split,n,hash)){assert.ok(!seenFixtures.has(x));seenFixtures.add(x);}
assert.equal(seenFixtures.size,25088);
for(const p of TRANSFER_PANELS)for(const x of transferFixtures(p,hash)){assert.ok(!seenFixtures.has(x));seenFixtures.add(x);}
assert.equal(seenFixtures.size,25216);
for(const seed of HIERARCHY_SEEDS)for(const [split,n] of [['gate',8],['development',HIERARCHY_DEV],['assessment',HIERARCHY_ASSESS]])for(const x of hierarchyFixtures(seed,split,n,hash)){assert.ok(!seenFixtures.has(x));seenFixtures.add(x);}
assert.equal(seenFixtures.size,26880);
for(const seed of BUDGET_SEEDS)for(const [split,n] of [['gate',8],['development',BUDGET_DEV],['assessment',BUDGET_ASSESS]])for(const x of budgetFixtures(seed,split,n,hash)){assert.ok(!seenFixtures.has(x));seenFixtures.add(x);}
assert.equal(seenFixtures.size,28544);
for(const seed of SEEDS)for(const [split,n] of [['gate',8],['development',DEV],['assessment',ASSESS]])for(const x of fixtures(seed,split,n,hash)){assert.ok(!seenFixtures.has(x));seenFixtures.add(x);}
assert.equal(seenFixtures.size,30208);
const ref=compileGenome(block);
const tag=x=>hash(DOMAIN+':tag:'+x).slice(0,8),mean=xs=>xs.reduce((s,x)=>s+x,0)/xs.length;
function qualify(g,gate){
 const c=verifyConstruction(g);assert.equal(c.status,'construction-verified');assert.equal(c.checksumBits,32);assert.equal(c.scheme,referenceCertificate.scheme);
 assert.deepEqual(c.sizes.map(({size,maxWords})=>({size,maxWords})),caps);assert.deepEqual(c.sizes.map(x=>x.capacity),referenceCertificate.sizes.map(x=>x.capacity));
 const v=validateCandidate(g,{fixtures:gate});assert.equal(v.status,'tested',v.reason);assert.equal(v.mutationAccepts,0);
 return {certificate:c,validation:{tests:v.tests,mutations:v.mutations,mutationAccepts:v.mutationAccepts}};
}

mkdirSync(out,{recursive:true});
const seed=selectedSeed,gate=[...syntheticFixtures(0),...fixtures(seed,'gate',8,hash)],dev=fixtures(seed,'development',DEV,hash),assessment=fixtures(seed,'assessment',ASSESS,hash);
qualify(block,gate);
const rngFor=key=>randomSource(Number.parseInt(hash(DOMAIN+':'+seed+':'+key).slice(0,8),16));
const top=exchanger.planning().strengths[STRENGTH].topEight;assert.equal(top.length,8);
const plan=JSON.parse(readFileSync(new URL('../../docs/research-paper/coordinated-exchange-planning-v1.json',import.meta.url)));
assert.equal(plan.referenceId,ref.id);assert.deepEqual(top[0].edges,plan.strengths[STRENGTH].topEight[0].edges);
const pair=top[0].edges;
const proposal=exchanger.propose(STRENGTH,rngFor('edge:0'),{includePool:true,edges:pair,poolSize:POOL});
assert.equal(proposal.status,'proposed');assert.equal(proposal.pool.length,POOL);
// Development invokes the native coherence proxy only, not semantic story scorers.
const devBase=dev.map(x=>{const t=nativeProbe(ref,x).text;return {hash:hash(t),coherence:scoreStory(model,t).coherent};});
function coherenceObserve(g){
 const c=compileGenome(g);
 return dev.map((x,i)=>{const t=nativeProbe(c,x).text;return {width:x.length/2,index:i%DEV,nativeReferenceSha256:devBase[i].hash,nativeCandidateSha256:hash(t),coherenceDelta:scoreStory(model,t).coherent-devBase[i].coherence};});
}
function reference(xs){return xs.map(x=>{
 const native=nativeProbe(ref,x),shared=rankProbe(ref,x,tag(x)),n=baseScore.score(native.text),s=baseScore.score(shared.text);
 assert.equal(n.unparsedFraction+s.unparsedFraction,0);
 return {native,shared,ns:n.semanticDistinctiveness,ss:s.semanticDistinctiveness,coherence:scoreStory(model,native.text).coherent,trace:traceStory(resources,shared.text)};
});}
function observe(g,edits,xs,baseline,n){
 const c=compileGenome(g),scorer=workspace.scorer(g);
 return xs.map((x,i)=>{
  const b=baseline[i],native=nativeProbe(c,x),shared=rankProbe(c,x,tag(x));
  assert.equal(shared.rank,b.shared.rank);
  // Avoid scanning the entire edits array for each trace twice.
  const hit=observedExposure([b.trace],edits).hit;assert.equal(shared.text!==b.shared.text,hit===1);
  const ns=scorer.score(native.text),ss=scorer.score(shared.text);assert.equal(ns.unparsedFraction+ss.unparsedFraction,0);
  return {width:x.length/2,index:i%n,nativeReferenceSha256:hash(b.native.text),nativeCandidateSha256:hash(native.text),sharedReferenceSha256:hash(b.shared.text),sharedCandidateSha256:hash(shared.text),nativeDelta:ns.semanticDistinctiveness-b.ns,sharedDelta:ss.semanticDistinctiveness-b.ss,nativeDistance:compareEncodings(b.native.text,native.text).normalizedDistance,sharedDistance:compareEncodings(b.shared.text,shared.text).normalizedDistance,sharedHit:hit,coherenceDelta:scoreStory(model,native.text).coherent-b.coherence};
 });
}
const pool=[];
for(const item of proposal.pool){
 const {genome,...a}=item,id=hash(canonicalJSON(genome));assert.notEqual(id,ref.id);assert.equal(canonicalJSON(genome.program),canonicalJSON(block.program));
 let q;try{q=qualify(genome,gate);}catch(e){pool.push({...a,id,status:'rejected',reason:String(e.message??e)});continue;}
 const filename=join(out,id+'.genome.json');try{writeFileSync(filename,JSON.stringify(genome,null,2)+'\n',{flag:'wx'});}catch(e){if(e.code!=='EEXIST')throw e;}
 const obs=coherenceObserve(genome);
 pool.push({...a,id,status:'qualified',...q,development:{obs,byWidth:coherenceSummary(obs,DEV)}});
}
const exposure=pool[0].exposure.map(x=>x.fullRankExposure);
for(let i=0;i<POOL;i+=2)verifyPlannedExposure({exposure,pool:pool.slice(i,i+2)},plan.strengths[STRENGTH].topEight[0],ledger);
const anchor=proposal.anchor,{choices,budgets}=select(decisionInputs(pool),anchor);
const lock={schema:DOMAIN,seed,referenceId:ref.id,pair,strength:STRENGTH,anchor,exposure,pool,choices,budgets,developmentFixtureSha256:hash(JSON.stringify(dev)),assessmentFixtureSha256:hash(JSON.stringify(assessment))};
const lockPath=join(out,'lock.json');writeFileSync(lockPath,JSON.stringify(lock,null,2)+'\n',{flag:'wx'});
const lockSha256=hash(readFileSync(lockPath));
const workspace=createSemanticDistinctivenessWorkspace(semantic),baseScore=workspace.scorer(block);
const baseline=reference(assessment),attempts={},cache=new Map();
for(const arm of ARMS){
 const choice=choices[arm];if(choice===null){attempts[arm]={choice,status:'missing'};continue;}
 const key=JSON.stringify(choice);
 if(!cache.has(key)){
  const record=choice===-1?null:pool[choice];
  if(record)assert.equal(record.status,'qualified');
  const g=record?JSON.parse(readFileSync(join(out,record.id+'.genome.json'))):block;
  assert.equal(hash(canonicalJSON(g)),record?.id??ref.id);
  const obs=observe(g,record?.edits??[],assessment,baseline,ASSESS);
  cache.set(key,{choice,id:record?.id??ref.id,status:record?'qualified':'retained',exposure:record?exposure:[0,0],obs,byWidth:widthSummary(obs,ASSESS)});
 }
 attempts[arm]=cache.get(key);
}
const row={seed,choices,budgets,attempts,lockSha256},result={schema:DOMAIN,referenceId:ref.id,row,summary:summarize([row]),workspaceStats:workspace.stats()};
writeFileSync(join(out,'report.json'),JSON.stringify(result,null,2)+'\n',{flag:'wx'});console.log(JSON.stringify(result.summary,null,2));
