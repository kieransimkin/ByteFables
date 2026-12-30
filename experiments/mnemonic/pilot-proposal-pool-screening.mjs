// Native public/synthetic-only pilot. All selection locks precede assessment.
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {readFileSync,mkdirSync,writeFileSync} from 'node:fs';
import {join} from 'node:path';
import {canonicalJSON} from './functional-ir.mjs';
import {compileGenome,validateCandidate,syntheticFixtures} from './functional-genome.mjs';
import {verifyConstruction} from './functional-certificate.mjs';
import {randomSource} from './evolve-functional.mjs';
import {trainQuality,scoreStory} from './quality-model.mjs';
import {createDevelopmentScorer} from './development-score-cache.mjs';
import {validateSemanticEmbeddings} from './semantic-quality-features.mjs';
import {validateLexicalEvidence,lexicalConfusions,scoreRecallDistinctiveness} from './lexical-fitness.mjs';
import {createSemanticDistinctivenessScorer} from './semantic-distinctiveness.mjs';
import {createSemanticExchanger,describeExchange} from './semantic-exchange.mjs';
import {fixtures as priorFixtures,PANELS as priorPanels} from './full-pool-transfer.mjs';
import {DOMAIN,SEEDS,WIDTHS,DEVELOPMENT,ASSESSMENT,HEADS,ARMS,COUNTS,
 fixtures,shortlist,decide} from './proposal-pool-screening.mjs';
import {SEEDS as factorialSeeds,COUNTS as factorialCounts,fixtures as factorialFixtures} from './objective-aggregation.mjs';
import {SEEDS as oldSeeds,COUNTS as oldCounts,fixtures as oldFixtures} from './objective-evolution.mjs';

const [local,qualified,out]=process.argv.slice(2);
assert.ok(local&&qualified&&out,'Usage: pilot-proposal-pool-screening.mjs LOCAL BLOCK_QUALIFICATION OUT');
const hash=x=>createHash('sha256').update(x).digest('hex');
const checked=(p,h)=>{const b=readFileSync(p);assert.equal(hash(b),h,'Pinned input mismatch: '+p);return b;};
const root=new URL('../../docs/research-paper/',import.meta.url);
const ledger=JSON.parse(readFileSync(new URL('native-payload-block-qualification-results-v1.json',root)));
const old=JSON.parse(checked(join(local,'fitness-results','report.json'),'ff5adeeb462be376c2377b5f572c6728b9df9519b324c0ef3963d1975b892e07'));
const ref=ledger.models.find(m=>m.mode==='payload-block-spread');assert.ok(ref);
const reference=JSON.parse(checked(join(qualified,ref.id+'.genome.json'),ref.fileSha256));
assert.equal(compileGenome(reference).id,ref.id);
checked(join(qualified,'report.json'),ledger.source.reportSha256);
checked(join(qualified,'lock.json'),ledger.source.lockSha256);
const labelsSha='80a1fc51b252c3ff3ee3f104ab44418d3e1d4d3a2b76f92f2126dc8851daadd2';
assert.equal(old.source.labelsSha256,labelsSha);
const {model}=trainQuality(JSON.parse(checked(new URL('./quality-labels-v0.json',import.meta.url),labelsSha)));
const semantic=validateSemanticEmbeddings(JSON.parse(checked(join(local,'fitness-evidence','semantic-embeddings.json'),old.source.evidenceSha256.embeddings)));
const lexical=validateLexicalEvidence(JSON.parse(checked(join(local,'fitness-evidence','pronunciation.json'),old.source.evidenceSha256.pronunciation)));
checked(join(local,'fitness-evidence','vocabulary.txt'),old.source.evidenceSha256.vocabulary);
const referenceCertificate=verifyConstruction(reference),caps=old.source.caps;
assert.equal(referenceCertificate.status,'construction-verified');
assert.equal(referenceCertificate.checksumBits,32);
assert.equal(referenceCertificate.scheme,'mixed-width-distinct-permutation+payload-block-spread');
assert.deepEqual(referenceCertificate.sizes.map(({size,maxWords})=>({size,maxWords})),caps);

const splits=Object.keys(COUNTS),panels=new Map(),seen=new Set();
for(const p of priorPanels)for(const x of priorFixtures(p,hash))seen.add(x);
for(const x of syntheticFixtures(0))seen.add(x);
for(const seed of oldSeeds)for(const split of Object.keys(oldCounts))for(const x of oldFixtures(seed,split,hash)){
 assert.ok(!seen.has(x),'Prior pilot fixture collision');seen.add(x);
}
for(const seed of factorialSeeds)for(const split of Object.keys(factorialCounts))for(const x of factorialFixtures(seed,split,hash)){
 assert.ok(!seen.has(x),'Factorial fixture collision');seen.add(x);
}
for(const seed of SEEDS){
 const rows={};
 for(const split of splits){
  const xs=fixtures(seed,split,hash);
  for(const x of xs){assert.ok(!seen.has(x),'Fixture collision');seen.add(x);}
  rows[split]=xs;
 }
 panels.set(seed,rows);
}
function construction(g){
 const c=verifyConstruction(g);
 assert.equal(c.status,'construction-verified');assert.equal(c.checksumBits,32);
 assert.equal(c.scheme,referenceCertificate.scheme);
 assert.deepEqual(c.sizes.map(({size,maxWords})=>({size,maxWords})),caps);
 assert.deepEqual(c.sizes.map(x=>x.capacity),referenceCertificate.sizes.map(x=>x.capacity));
 return c;
}
function qualify(g,gate){
 const c=construction(g);
 const v=validateCandidate(g,{fixtures:gate});
 assert.equal(v.status,'tested',v.reason);assert.equal(v.tests,gate.length);
 assert.equal(v.mutationAccepts,0);
 return {certificate:c,validation:{tests:v.tests,mutations:v.mutations,mutationAccepts:v.mutationAccepts}};
}
const METRICS=[...HEADS,'recallDistinctiveness','semanticDistinctiveness'];
function score(g,xs,assessment=false){
 const codec=compileGenome(g),keys=assessment?METRICS:HEADS;
 const risk=assessment?createSemanticDistinctivenessScorer(g,semantic):null;
 const confusions=assessment?lexicalConfusions(lexical,g):null;
 const byWidth=Object.fromEntries(WIDTHS.map(w=>[w,[]]));
 for(const x of xs){
  const enc=codec.run('encode',[x]).value;assert.equal(enc.tag,'some');
  assert.deepEqual(codec.run('decode',[enc.value]).value,{tag:'some',value:x});
  const w=x.length/2;assert.ok(WIDTHS.includes(w));
  assert.equal(enc.value.trim().split(/\s+/).length,w===32?23:24);
  const q=scoreStory(model,enc.value);
  const p=assessment?scoreRecallDistinctiveness(lexical,enc.value,confusions.confusable):{};
  const s=assessment?risk.score(enc.value):{};
  const scores=Object.fromEntries(keys.map(k=>[k,({...q,...p,...s})[k]]));
  assert.ok(Object.values(scores).every(v=>Number.isFinite(v)&&v>=0&&v<=1));
  byWidth[w].push({storySha256:hash(enc.value),scores});
 }
 const means=Object.fromEntries(WIDTHS.map(w=>{
  assert.ok(byWidth[w].length);
  return [w,Object.fromEntries(keys.map(k=>[k,byWidth[w].reduce((a,r)=>a+r.scores[k],0)/byWidth[w].length]))];
 }));
 return assessment?{means,rows:byWidth}:means;
}
mkdirSync(out,{recursive:true});
const write=(name,data)=>{const raw=JSON.stringify(data,null,2)+'\n';writeFileSync(join(out,name),raw,{flag:'wx'});return hash(raw);};
const stored=new Set();
function store(row){
 if(stored.has(row.id))return;
 assert.equal(hash(canonicalJSON(row.genome)),row.id);
 write(row.id+'.genome.json',row.genome);stored.add(row.id);
}
const locked=[],developmentCompute=[];
for(const seed of SEEDS){
 const fs=panels.get(seed),gate=[...syntheticFixtures(0),...fs.gate];
 const developmentScorer=createDevelopmentScorer({compile:compileGenome,score:text=>scoreStory(model,text)});
 const base={id:ref.id,genome:reference,status:'qualified',...qualify(reference,gate),
  development:developmentScorer.evaluate(reference,fs)};
 store(base);
 const rngSeed=Number.parseInt(hash(DOMAIN+':'+seed+':pool:rng').slice(0,8),16);
 const ex=createSemanticExchanger(reference,semantic);
 const original=ex.propose(randomSource(rngSeed),'random-exchange');
 assert.equal(original.proposal.status,'proposed','Declared reference must have eligible exchanges');
 const proposal=original.proposal,screenCache=new Map(),gateCache=new Map();
 const rows=proposal.samples.map((sample,index)=>{
  const genome=ex.candidateAt(proposal,index),id=hash(canonicalJSON(genome));
  const edit=describeExchange(reference,genome);
  assert.ok(edit&&id!==ref.id);
  if(index===proposal.randomIndex)assert.equal(id,hash(canonicalJSON(original.genome)));
  if(!screenCache.has(id)){
   let row;
   // Construction and exact recovery on public development fixtures only.
   // Screening does not constitute full native qualification.
   try{
    construction(genome);
    row={id,genome,status:'screened',
     development:developmentScorer.evaluate(genome,fs)};
   }catch(err){row={id,status:'screen-rejected',reason:String(err.message).slice(0,240)};}
   screenCache.set(id,row);
  }
  return {...screenCache.get(id),index,edit};
 });
 const fullGate=row=>{
  if(!gateCache.has(row.id)){
   let result;
   try{result={status:'qualified',...qualify(row.genome,gate)};}
   catch(err){result={status:'rejected',reason:String(err.message).slice(0,240)};}
   gateCache.set(row.id,result);
   if(result.status==='qualified')store(row);
  }
  return gateCache.get(row.id);
 };
 const choices=ARMS.map(arm=>{
  const chosen=shortlist(rows,proposal.randomIndex,base,arm.goal,arm.method);
  return {arm,...decide(chosen,base,arm.goal,fullGate)};
 });
 const {genome:ignored,...baseRecord}=base;
 const lock={schema:DOMAIN,seed,reference:baseRecord,rngSeed,proposal,
  gateFixtureSha256:hash(JSON.stringify(gate)),
  developmentFixtureSha256:Object.fromEntries(DEVELOPMENT.map(p=>[p,hash(JSON.stringify(fs[p]))])),
  rows:rows.map(({genome,...row})=>row),choices,
  costs:{sampleSlots:rows.length,distinctScreenAttempts:screenCache.size,
   screenPasses:[...screenCache.values()].filter(r=>r.status==='screened').length,
   distinctFullGateAttempts:gateCache.size,
   logicalFullGateAttempts:choices.filter(c=>['qualified','rejected'].includes(c.gate)).length}};
 const lockSha256=write('lock-'+seed+'.json',lock);
 const finalIds=new Set(choices.map(c=>c.selectedId).filter(id=>id!==ref.id));
 const finalists=new Map([...finalIds].map(id=>[id,screenCache.get(id)]));
 assert.ok([...finalists.values()].every(r=>r?.status==='screened'&&gateCache.get(r.id)?.status==='qualified'));
 developmentCompute.push({seed,lockSha256,...developmentScorer.stats(),retainedNonreferenceGenomes:finalists.size});
 locked.push({seed,lockSha256,base,choices,finalists,costs:lock.costs});
 console.log('Locked proposal pool for seed '+seed);
}
// Only qualified final identities and the reference are assessed.
const runs=[];
for(const {seed,lockSha256,base,choices,finalists,costs} of locked){
 const fs=panels.get(seed),held=new Map();
 const assess=row=>{
  if(!held.has(row.id))held.set(row.id,Object.fromEntries(ASSESSMENT.map(p=>[p,score(row.genome,fs[p],true)])));
  return held.get(row.id);
 };
 const baseline=assess(base);
 const arms=choices.map(choice=>{
  const final=choice.selectedId===ref.id?base:finalists.get(choice.selectedId);
  assert.ok(final);
  const quality=assess(final);
  const delta=Object.fromEntries(ASSESSMENT.map(p=>[p,Object.fromEntries(WIDTHS.map(w=>[w,
   Object.fromEntries(METRICS.map(k=>[k,quality[p].means[w][k]-baseline[p].means[w][k]]))]))]));
  return {...choice,id:final.id,referenceRetained:final.id===ref.id,quality,delta};
 });
 runs.push({seed,lockSha256,costs,assessmentFixtureSha256:Object.fromEntries(ASSESSMENT.map(p=>[p,hash(JSON.stringify(fs[p]))])),baseline,arms});
}
const paired=runs.flatMap(run=>['absurd','diligent'].map(goal=>{
 const a=run.arms.find(r=>r.arm.id===goal+'-random'),b=run.arms.find(r=>r.arm.id===goal+'-screened');
 return {seed:run.seed,goal,sameId:a.id===b.id,
  delta:Object.fromEntries(ASSESSMENT.map(p=>[p,Object.fromEntries(WIDTHS.map(w=>[w,
   Object.fromEntries(METRICS.map(k=>[k,b.delta[p][w][k]-a.delta[p][w][k]]))]))]))};
}));
const reportSha256=write('report.json',{schema:DOMAIN,modelFamily:'GlimmerFable',source:{referenceId:ref.id,referenceFileSha256:ref.fileSha256,
 qualificationReportSha256:ledger.source.reportSha256,labelsSha256:labelsSha,evidenceSha256:old.source.evidenceSha256,caps},
 config:{seeds:SEEDS,arms:ARMS,counts:COUNTS,samplesPerPool:16,maxFullGateAttemptsPerArm:1},
 runs,paired,selectedModel:null,admittedSources:0,humanMemorabilityMeasured:false,
 limitations:'Fixed reference-parent pools, shared screening cost, unequal development scoring budgets; matched at-most-one full gate per arm, not equal total compute. Two seeds; no human evidence or promotion.'});

// Additive diagnostics are deliberately outside the scientific report and locks.
write('development-compute.json',{schema:'BFL-screening-development-compute/1',reportSha256,
 seeds:developmentCompute,cacheScope:'one frozen quality model per seed; exact story text',
 limitations:'Development scoring calls only; no full-gate or assessment counts, wall-time or peak-memory estimate.'});
