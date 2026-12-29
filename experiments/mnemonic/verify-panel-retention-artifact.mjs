// Artifact-only verification: does not repeat native encoding or qualification.
import assert from 'node:assert/strict';
import {readFileSync,readdirSync,writeFileSync} from 'node:fs';
import {join} from 'node:path';
import {createHash} from 'node:crypto';
import {canonicalJSON} from './functional-ir.mjs';
import {describeExchange,createSemanticExchanger} from './semantic-exchange.mjs';
import {storySelectionConfig,storyFixtures} from './story-selection.mjs';
import {ARMS,PANELS,REFERENCE,config as panelConfig,fixtures as panelFixtures,selectArms,summary as summarize} from './panel-retention.mjs';
import {verifyReferenceMapping} from './verify-panel-reference.mjs';
import {longConfig,longFixtures} from './native-long-width.mjs';
import {randomSource} from './evolve-functional.mjs';
import {syntheticFixtures,SIZES} from './functional-genome.mjs';
import {verifyConstruction} from './functional-certificate.mjs';
import {makePublicFixtures} from './matched-fitness-search.mjs';
import {descendantConfig,verifyDescendantFixtureDisjointness} from './descendant-experiment-config.mjs';
import {addAllocationFixtures} from './native-allocation-config.mjs';
import {widthDeltas} from './width-balanced-fitness.mjs';
import {verifyOperatorMapping} from './verify-operator-mapping.mjs';
const [dir,expected,local,out]=process.argv.slice(2);
assert.ok(dir&&local&&out&&/^[a-f0-9]{64}$/.test(expected??''),'Usage: verify-panel-retention-artifact.mjs ARTIFACT REPORT_SHA256 LOCAL OUTPUT');
const hash=x=>createHash('sha256').update(x).digest('hex');
const read=name=>readFileSync(join(dir,name)),raw=read('report.json');
assert.equal(hash(raw),expected);
const report=JSON.parse(raw);
const blocks=JSON.parse(readFileSync(new URL('../../docs/research-paper/native-payload-block-qualification-results-v1.json',import.meta.url)));
const config=panelConfig();
assert.equal(report.schema,'BFL-panel-retention/1');assert.deepEqual(report.config,config);
const ref=blocks.models.find(m=>m.mode==='payload-block-spread');assert.ok(ref);
assert.equal(report.source.referenceId,ref.id);assert.equal(report.source.referenceFileSha256,ref.fileSha256);
assert.equal(report.source.qualificationReportSha256,blocks.source.reportSha256);
assert.equal(report.source.localReportSha256,'ff5adeeb462be376c2377b5f572c6728b9df9519b324c0ef3963d1975b892e07');
assert.deepEqual(report.source.evidenceSha256,{pronunciation:'e266fd49b9ad950ba36190d06ec13a62c607e36890b08b5a700af2facdb53577',embeddings:'c74dee8a22a088143b5ef6b623a688e152b6f9c17c2fc06075266f8fd75ef435',vocabulary:'02f55e5c7a4198bf8d10770102eb1478b5d80690f4c145b82a10b9d9e7d35a4a'});
assert.equal(report.source.labelsSha256,'80a1fc51b252c3ff3ee3f104ab44418d3e1d4d3a2b76f92f2126dc8851daadd2');
const caps=[{size:32,maxWords:23},{size:33,maxWords:24},{size:256,maxWords:163},{size:264,maxWords:168}];assert.deepEqual(report.source.caps,caps);
assert.equal(verifyDescendantFixtureDisjointness(hash),2304);
const fixtures=new Set(),states=new Set(),files={'report.json':expected},genomes=new Map();
for(const profile of ['initial','replication'])for(const seed of descendantConfig(profile).seeds)for(const split of ['selection','holdout'])for(const x of makePublicFixtures(seed,split,split==='selection'?32:64,hash))fixtures.add(x);
for(const seed of Array.from({length:16},(_,i)=>0x4d463d01+i))for(const split of ['selection','holdout'])for(const x of makePublicFixtures(seed,split,split==='selection'?32:64,hash)){assert.ok(!fixtures.has(x));fixtures.add(x);}
assert.equal(fixtures.size,5376);
for(const seed of Array.from({length:16},(_,i)=>0x4d463e01+i))for(const split of ['selection','holdout'])for(const x of makePublicFixtures(seed,split,split==='selection'?32:64,hash)){assert.ok(!fixtures.has(x));fixtures.add(x);}
assert.equal(fixtures.size,8448);
const qualificationFixtures=[...syntheticFixtures(0),...SIZES.flatMap(size=>Array.from({length:16},(_,i)=>Array.from({length:Math.ceil(size/32)},(_,j)=>hash('BFL-native-payload-block-qualification/1:'+size+':'+i+':'+j)).join('').slice(0,2*size)))];
assert.equal(hash(JSON.stringify(qualificationFixtures)),blocks.fixtureSha256);
for(const x of qualificationFixtures.filter(x=>!syntheticFixtures(0).includes(x))){assert.ok(!fixtures.has(x));fixtures.add(x);}
assert.equal(fixtures.size,8512);
assert.equal(addAllocationFixtures(fixtures,'initial',hash),11584);
assert.equal(addAllocationFixtures(fixtures,'replication',hash),14656);
for(const seed of longConfig().seeds)for(const split of ['gate','assessment'])for(const x of longFixtures(seed,split,split==='gate'?8:16,hash)){assert.ok(!fixtures.has(x));fixtures.add(x);}
assert.equal(fixtures.size,15040);
for(const seed of Array.from({length:16},(_,i)=>0x4d464201+i))for(const split of ['selection','holdout'])for(const x of makePublicFixtures(seed,split,split==='selection'?32:64,hash)){assert.ok(!fixtures.has(x));fixtures.add(x);}
assert.equal(fixtures.size,18112);
const historical=storySelectionConfig();
for(const seed of historical.seeds)for(const [split,n] of [['gate',historical.gatePerSize],['development',historical.developmentPerSize],['assessment',historical.assessmentPerSize]])for(const x of storyFixtures(seed,split,n,hash)){assert.ok(!fixtures.has(x));fixtures.add(x);}
assert.equal(fixtures.size,19520);
function genome(id){
 assert.match(id,/^[a-f0-9]{64}$/);
 if(!genomes.has(id)){const name=id+'.genome.json',bytes=read(name),g=JSON.parse(bytes);assert.equal(hash(canonicalJSON(g)),id);files[name]=hash(bytes);genomes.set(id,g);}
 return genomes.get(id);
}
const reference=genome(ref.id);assert.equal(files[ref.id+'.genome.json'],ref.fileSha256);
const evidenceRaw=readFileSync(join(local,'fitness-evidence','semantic-embeddings.json'));
assert.equal(hash(evidenceRaw),report.source.evidenceSha256.embeddings);
const exchanger=createSemanticExchanger(reference,JSON.parse(evidenceRaw));
assert.equal(exchanger.eligiblePairs,report.source.eligiblePairs);assert.equal(exchanger.eligiblePairs,1373);
const referenceCertificate=verifyConstruction(reference);assert.equal(referenceCertificate.status,'construction-verified');
assert.equal(referenceCertificate.scheme,'mixed-width-distinct-permutation+payload-block-spread');
const counts={qualified:0,rejected:0},selectedCounts={qualified:0,missing:0},uniqueAssessments=new Set(),uniqueQualified=new Set(),uniqueDevelopment=new Set(),certificates=new Map();
function gate(id,c,v){
 assert.equal(c.status,'construction-verified');assert.equal(c.checksumBits,32);assert.deepEqual(c.sizes.map(({size,maxWords})=>({size,maxWords})),caps);
 assert.equal(c.scheme,referenceCertificate.scheme);assert.deepEqual(c.sizes.map(x=>x.capacity),referenceCertificate.sizes.map(x=>x.capacity));
 assert.equal(v.tests,28);assert.equal(v.mutationAccepts,0);assert.ok(Number.isInteger(v.mutations)&&v.mutations>0);
 if(!certificates.has(id))certificates.set(id,verifyConstruction(genome(id)));
 assert.deepEqual(c,certificates.get(id));
}
function quality(q){
 assert.equal(q.stories,128);assert.deepEqual(Object.keys(q.bySize).sort(),['32','33']);
 for(const w of [32,33])assert.equal(q.bySize[w].stories,64);
 for(const [k,v] of Object.entries(q.bySize[32])){
  if(k==='stories')continue;
  for(const w of [32,33])assert.ok(Number.isFinite(q.bySize[w][k])&&q.bySize[w][k]>=0&&q.bySize[w][k]<=1);
  assert.ok(Number.isFinite(q[k])&&Math.abs(q[k]-(q.bySize[32][k]+q.bySize[33][k])/2)<1e-12,k);
 }
 assert.equal(q.overlap.pairs,2016);
 for(const k of ['wordPairs','nearPairs','exactPairs'])assert.ok(Number.isInteger(q.overlap[k])&&q.overlap[k]>=0&&q.overlap[k]<=2016);
}
const unit=x=>Number.isFinite(x)&&x>=0&&x<=1;
function verifyPanel(d,baseline){
 verifyOperatorMapping(d.mapping,config.developmentPerSize);
 for(const w of [32,33]){
  assert.ok(unit(d.semantic[w]));assert.ok(unit(baseline[w]));
  assert.equal(d.semanticDelta[w],d.semantic[w]-baseline[w]);
  assert.equal(d.distance[w],d.mapping.byWidth[w].meanNormalizedDistance);
 }
}
function verifyDevelopment(d,baseline,reference=false){
 assert.deepEqual(Object.keys(d.panels),PANELS);
 assert.deepEqual(Object.keys(baseline),PANELS);
 for(const p of PANELS){
  verifyPanel(d.panels[p],baseline[p]);
  if(reference){
   assert.deepEqual(d.panels[p].semantic,baseline[p]);
   verifyReferenceMapping(d.panels[p].mapping,config.developmentPerSize);
  }
 }
}
assert.deepEqual(report.runs.map(r=>r.seed),config.seeds);
for(const run of report.runs){
 const seed=run.seed,rngSeed=Number.parseInt(hash(config.rngDomain+':'+seed+':rng').slice(0,8),16),selectionSeed=Number.parseInt(hash(config.rngDomain+':'+seed+':selection-rng').slice(0,8),16);
 assert.equal(run.rngSeed,rngSeed);assert.equal(run.selectionSeed,selectionSeed);
 for(const state of [rngSeed,selectionSeed]){assert.ok(!states.has(state));states.add(state);}
 assert.deepEqual(Object.keys(run.developmentFixtureSha256),PANELS);
 for(const [split,n,digest] of [['gate',config.gatePerSize,run.gateFixtureSha256],...PANELS.map(p=>[p,config.developmentPerSize,run.developmentFixtureSha256[p]]),['assessment',config.assessmentPerSize,run.assessmentFixtureSha256]]){
  const f=panelFixtures(seed,split,n,hash);assert.equal(hash(JSON.stringify(f)),digest);
  for(const x of f){assert.ok(!fixtures.has(x));fixtures.add(x);}
 }
 const name='proposals-'+seed+'.json',lockRaw=read(name);files[name]=hash(lockRaw);assert.equal(files[name],run.lockSha256);
 const lock=JSON.parse(lockRaw);assert.equal(lock.seed,seed);
 const {proposal}=exchanger.propose(randomSource(rngSeed),'random-exchange');
 assert.deepEqual(lock.proposal,proposal);assert.equal(proposal.status,'proposed');
 gate(ref.id,lock.baselineGate.certificate,lock.baselineGate.validation);quality(run.baseline);
 verifyDevelopment(lock.referenceDevelopment,lock.baselineDevelopment,true);
 assert.deepEqual(lock.pool.map(p=>p.index),Array.from({length:config.poolSize},(_,i)=>i));
 const unique=new Map();
 for(const [index,p] of lock.pool.entries()){
  assert.ok(Object.hasOwn(counts,p.status));counts[p.status]++;
  assert.equal(p.localGain,proposal.samples[index].gain);
  const g=genome(p.id),expectedGenome=exchanger.candidateAt(proposal,index);
  assert.equal(hash(canonicalJSON(expectedGenome)),p.id);
  assert.ok(p.id!==ref.id&&p.edit);assert.deepEqual(describeExchange(reference,g),p.edit);
  if(p.status==='qualified'){
   gate(p.id,p.certificate,p.validation);verifyDevelopment(p.development,lock.baselineDevelopment);
   uniqueQualified.add(p.id);uniqueDevelopment.add(seed+':'+p.id);
   assert.ok(!Object.hasOwn(p,'reason'));
  }else{
   assert.ok(typeof p.reason==='string'&&p.reason.length);
   for(const k of ['certificate','validation','development'])assert.ok(!Object.hasOwn(p,k));
  }
  const {index:slot,localGain,...rest}=p;
  if(unique.has(p.id))assert.deepEqual(unique.get(p.id),rest);else unique.set(p.id,rest);
 }
 assert.deepEqual(run.poolCounts,{slots:config.poolSize,distinct:unique.size,qualified:lock.pool.filter(p=>p.status==='qualified').length,rejected:lock.pool.filter(p=>p.status==='rejected').length});
 const chosen=selectArms(lock.pool,randomSource(selectionSeed));assert.deepEqual(lock.chosen,chosen);
 const selected=ARMS.map(arm=>chosen[arm]===null?{arm,index:null,id:null,status:'missing'}:chosen[arm]===REFERENCE?{arm,index:REFERENCE,id:ref.id,status:'qualified'}:{arm,index:chosen[arm],id:lock.pool[chosen[arm]].id,status:'qualified'});
 assert.deepEqual(lock.selected,selected);assert.deepEqual(run.attempts.map(a=>a.arm),ARMS);
 const held=new Map();
 for(const [index,a] of run.attempts.entries()){
  const row=selected[index];assert.ok(Object.hasOwn(selectedCounts,a.status));selectedCounts[a.status]++;
  if(row.status==='missing'){assert.deepEqual(a,row);continue;}
  const p=row.index===REFERENCE?{development:lock.referenceDevelopment}:lock.pool[row.index];
  for(const k of ['arm','index','id','status'])assert.equal(a[k],row[k]);
  assert.deepEqual(a.development,p.development);
  assert.equal(a.sharedIdentity,selected.filter(x=>x.id===a.id).length>1);
  quality(a.quality);assert.deepEqual(verifyOperatorMapping(a.mapping,config.assessmentPerSize),a.mappingFitness);
  assert.deepEqual(widthDeltas(a.quality,run.baseline),a.qualityDeltaByWidth);
  if(row.index===REFERENCE){
   assert.equal(a.arm,'retain-reference');assert.deepEqual(a.quality,run.baseline);
   verifyReferenceMapping(a.mapping,config.assessmentPerSize);
   assert.deepEqual(a.mappingFitness,{byWidth:{32:1,33:1},worstWidth:1});
   for(const q of Object.values(a.qualityDeltaByWidth))for(const x of Object.values(q))assert.equal(x,0);
  }
  uniqueAssessments.add(seed+':'+a.id);
  const assessment={quality:a.quality,mapping:a.mapping,qualityDeltaByWidth:a.qualityDeltaByWidth,mappingFitness:a.mappingFitness};
  if(held.has(a.id))assert.deepEqual(held.get(a.id),assessment);else held.set(a.id,assessment);
 }
}
assert.equal(fixtures.size,20928);
assert.equal(Object.values(counts).reduce((a,b)=>a+b,0),128);
assert.equal(Object.values(selectedCounts).reduce((a,b)=>a+b,0),32);
const summary=summarize(report.runs);
for(const k of ['byArm','paired','semanticEffectConvention'])assert.deepEqual(JSON.parse(JSON.stringify(summary[k])),report[k]); // Match JSON's signed-zero representation.
assert.deepEqual(readdirSync(dir).sort(),Object.keys(files).sort(),'Unexpected or missing artifact members');
const result={schema:'BFL-panel-retention-preflight/1',reportSha256:expected,counts,selectedCounts,retainedReferences:report.byArm['retain-reference'].retained,uniqueSeedDevelopment:uniqueDevelopment.size,uniqueDevelopmentObservations:32*uniqueDevelopment.size,uniqueGenomeFiles:genomes.size,uniqueQualifiedGenomes:uniqueQualified.size,uniqueSeedAssessments:uniqueAssessments.size,uniqueAssessmentObservations:128*uniqueAssessments.size,files,limitations:'Artifact identities, regenerated pools and choices, construction certificates, fixture provenance, locks, stored finite gates and development/assessment arithmetic verified. Reference retention is checked as exact identity with zero distance and all zero deltas. Native encoding, finite mutation trials and quality scoring require the deterministic rerun.'};
writeFileSync(out,JSON.stringify(result,null,2)+'\n',{flag:'wx'});console.log(JSON.stringify(result,null,2));
