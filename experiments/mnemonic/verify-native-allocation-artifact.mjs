// Artifact-only verification: does not repeat native encoding or qualification.
import assert from 'node:assert/strict';
import {readFileSync,readdirSync,writeFileSync} from 'node:fs';
import {join} from 'node:path';
import {createHash} from 'node:crypto';
import {canonicalJSON} from './functional-ir.mjs';
import {RANK_OPERATORS,describeRankEdit,transposeWordRanks} from './sparse-rank-operators.mjs';
import {MODES,nativeAllocationSummary} from './native-allocation-summary.mjs';
import {rotateWordRanks} from './constructive-search.mjs';
import {randomSource} from './evolve-functional.mjs';
import {syntheticFixtures,SIZES} from './functional-genome.mjs';
import {makePayloadBlockCandidate} from './payload-block-candidate.mjs';
import {verifyConstruction} from './functional-certificate.mjs';
import {makePublicFixtures} from './matched-fitness-search.mjs';
import {descendantConfig,verifyDescendantFixtureDisjointness} from './descendant-experiment-config.mjs';
import {nativeAllocationConfig,addAllocationFixtures} from './native-allocation-config.mjs';
import {widthDeltas} from './width-balanced-fitness.mjs';
import {verifyOperatorMapping} from './verify-operator-mapping.mjs';
const [dir,expected,out,profile='initial']=process.argv.slice(2);
assert.ok(dir&&out&&/^[a-f0-9]{64}$/.test(expected??''),'Usage: verify-native-allocation-artifact.mjs ARTIFACT REPORT_SHA256 OUTPUT [initial|replication]');
const hash=x=>createHash('sha256').update(x).digest('hex');
const read=name=>readFileSync(join(dir,name)),raw=read('report.json');
assert.equal(hash(raw),expected);
const report=JSON.parse(raw),ledger=JSON.parse(readFileSync(new URL('../../docs/research-paper/suffix-qualification-results-v1.json',import.meta.url)));
const blocks=JSON.parse(readFileSync(new URL('../../docs/research-paper/native-payload-block-qualification-results-v1.json',import.meta.url)));
const config=nativeAllocationConfig(profile);
assert.equal(report.schema,'BFL-native-allocation-panel/1');assert.deepEqual(report.config,config);
assert.deepEqual(report.source.references,blocks.models.map(({mode,id})=>({mode,id})));
assert.equal(report.source.suffixQualificationReportSha256,ledger.source.reportSha256);assert.equal(report.source.blockQualificationReportSha256,blocks.source.reportSha256);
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
if(profile==='replication')assert.equal(addAllocationFixtures(fixtures,'initial',hash),11584);
function genome(id){
 assert.match(id,/^[a-f0-9]{64}$/);
 if(!genomes.has(id)){const name=id+'.genome.json',bytes=read(name),g=JSON.parse(bytes);assert.equal(hash(canonicalJSON(g)),id);files[name]=hash(bytes);genomes.set(id,g);}
 return genomes.get(id);
}
const refs=blocks.models.map(m=>({...m,genome:genome(m.id)}));
assert.equal(refs[0].id,ledger.candidateId);
for(const [i,m] of refs.entries()){
 assert.equal(files[m.id+'.genome.json'],m.fileSha256);
 if(i)assert.deepEqual(m.genome,makePayloadBlockCandidate(refs[0].genome,m.mode));
}
const counts={qualified:0,rejected:0,'no-op':0},uniqueAssessments=new Set(),uniqueQualified=new Set(),certificates=new Map();
function gate(id,c,v){
 assert.equal(c.status,'construction-verified');assert.equal(c.checksumBits,32);assert.deepEqual(c.sizes.map(({size,maxWords})=>({size,maxWords})),caps);
 assert.equal(v.tests,76);assert.equal(v.mutationAccepts,0);assert.ok(Number.isInteger(v.mutations)&&v.mutations>0);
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
assert.deepEqual(report.runs.map(r=>r.seed),config.seeds);
for(const run of report.runs){
 const seed=run.seed,rngSeed=Number.parseInt(hash(config.rngDomain+':'+seed+':rng').slice(0,8),16);
 assert.equal(run.rngSeed,rngSeed);assert.ok(!states.has(rngSeed));states.add(rngSeed);
 for(const [split,n,key] of [['selection',32,'gateFixtureSha256'],['holdout',64,'assessmentFixtureSha256']]){
  const f=makePublicFixtures(seed,split,n,hash);assert.equal(hash(JSON.stringify(f)),run[key]);
  for(const x of f){assert.ok(!fixtures.has(x));fixtures.add(x);}
 }
 const name='proposals-'+seed+'.json',lockRaw=read(name);files[name]=hash(lockRaw);assert.equal(files[name],run.lockSha256);
 const lock=JSON.parse(lockRaw);assert.deepEqual(lock.map(m=>m.mode),MODES);assert.deepEqual(run.modes.map(m=>m.mode),MODES);
 for(const [j,m] of run.modes.entries()){
  const ref=refs[j],l=lock[j];assert.equal(m.referenceId,ref.id);assert.equal(l.referenceId,ref.id);
  gate(ref.id,m.baselineGate.certificate,m.baselineGate.validation);quality(m.baseline);
  assert.deepEqual(m.attempts.map(a=>a.operator),RANK_OPERATORS);assert.deepEqual(l.attempts.map(a=>a.operator),RANK_OPERATORS);
  const unique=new Map();
  for(const [i,a] of m.attempts.entries()){
   const {operator,id,edit,status,reason,sharedIdentity}=a;
   assert.ok(Object.hasOwn(counts,status));counts[status]++;
   assert.deepEqual(l.attempts[i],{operator,id,edit,status,...(reason?{reason}:{}),sharedIdentity});
   assert.equal(sharedIdentity,m.attempts.filter(x=>x.id===id).length>1);
   const g=genome(id);
   assert.deepEqual(describeRankEdit(ref.genome,g,operator),edit);
   const rng=randomSource(rngSeed),proposed=operator==='rotation'?rotateWordRanks(ref.genome,rng):transposeWordRanks(ref.genome,rng);
   assert.equal(hash(canonicalJSON(proposed)),id);
   assert.deepEqual(edit,run.modes[0].attempts[i].edit);
   assert.equal(canonicalJSON(g.resources),canonicalJSON(genome(run.modes[0].attempts[i].id).resources));
   assert.equal(edit===null,id===ref.id);
   if(edit===null)assert.equal(status,'no-op');else assert.notEqual(status,'no-op');
   if(status==='qualified'){
    gate(id,a.certificate,a.validation);quality(a.quality);
    assert.deepEqual(verifyOperatorMapping(a.mapping,64),a.mappingFitness);
    assert.deepEqual(widthDeltas(a.quality,m.baseline),a.qualityDeltaByWidth);
    uniqueAssessments.add(seed+':'+id);uniqueQualified.add(id);
    const assessment={certificate:a.certificate,validation:a.validation,quality:a.quality,mapping:a.mapping,qualityDeltaByWidth:a.qualityDeltaByWidth,mappingFitness:a.mappingFitness};
    if(unique.has(id))assert.deepEqual(unique.get(id),assessment);else unique.set(id,assessment);
   }else{
    assert.ok(reason);for(const k of ['certificate','validation','quality','mapping','qualityDeltaByWidth','mappingFitness'])assert.ok(!Object.hasOwn(a,k));
   }
  }
  const edits=m.attempts.filter(a=>a.edit).map(a=>a.edit);for(const e of edits)for(const k of ['sentence','node','index','wordsBefore'])assert.equal(e[k],edits[0][k]);
  for(const a of m.attempts)for(const b of m.attempts.filter(x=>x.id===a.id))assert.equal(a.status,b.status);
 }
}
assert.equal(fixtures.size,profile==='initial'?11584:14656);assert.equal(Object.values(counts).reduce((a,b)=>a+b,0),96);
const summary=nativeAllocationSummary(report.runs);
for(const k of ['byMode','baselineQuality','paired'])assert.deepEqual(summary[k],report[k]);
assert.deepEqual(readdirSync(dir).sort(),Object.keys(files).sort(),'Unexpected or missing artifact members');
const result={schema:'BFL-native-allocation-preflight/1',reportSha256:expected,counts,uniqueGenomeFiles:genomes.size,uniqueQualifiedGenomes:uniqueQualified.size,uniqueSeedAssessments:uniqueAssessments.size,uniqueAssessmentObservations:128*uniqueAssessments.size,files,limitations:'Artifact identities, deterministic proposals, construction certificates, fixture provenance, locks, stored finite gates and arithmetic verified. Native encoding, finite mutation trials and quality scoring require the deterministic rerun.'};
writeFileSync(out,JSON.stringify(result,null,2)+'\n',{flag:'wx'});console.log(JSON.stringify(result,null,2));
