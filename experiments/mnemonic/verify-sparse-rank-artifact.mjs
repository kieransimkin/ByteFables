// Artifact-only verification: does not repeat native encoding or qualification.
import assert from 'node:assert/strict';
import {readFileSync,readdirSync,writeFileSync} from 'node:fs';
import {join} from 'node:path';
import {createHash} from 'node:crypto';
import {canonicalJSON} from './functional-ir.mjs';
import {RANK_OPERATORS,describeRankEdit,sparseRankSummary} from './sparse-rank-operators.mjs';
import {makePublicFixtures} from './matched-fitness-search.mjs';
import {descendantConfig,verifyDescendantFixtureDisjointness} from './descendant-experiment-config.mjs';
import {widthDeltas} from './width-balanced-fitness.mjs';
import {verifyOperatorMapping} from './verify-operator-mapping.mjs';
const [dir,expected,out]=process.argv.slice(2);
assert.ok(dir&&out&&/^[a-f0-9]{64}$/.test(expected??''),'Usage: verify-sparse-rank-artifact.mjs ARTIFACT REPORT_SHA256 OUTPUT');
const hash=x=>createHash('sha256').update(x).digest('hex');
const read=name=>readFileSync(join(dir,name)),raw=read('report.json');
assert.equal(hash(raw),expected);
const report=JSON.parse(raw),ledger=JSON.parse(readFileSync(new URL('../../docs/research-paper/suffix-qualification-results-v1.json',import.meta.url)));
const config={seeds:Array.from({length:16},(_,i)=>0x4d463e01+i),operators:[...RANK_OPERATORS],gatePerSize:32,assessmentPerSize:64,rngDomain:'BFL-sparse-rank-operators/1'};
assert.equal(report.schema,'BFL-sparse-rank-operators/1');assert.deepEqual(report.config,config);
assert.equal(report.source.referenceId,ledger.candidateId);assert.equal(report.source.referenceFileSha256,ledger.source.candidateFileSha256);assert.equal(report.source.qualificationReportSha256,ledger.source.reportSha256);
assert.equal(report.source.localReportSha256,'ff5adeeb462be376c2377b5f572c6728b9df9519b324c0ef3963d1975b892e07');
assert.deepEqual(report.source.evidenceSha256,{pronunciation:'e266fd49b9ad950ba36190d06ec13a62c607e36890b08b5a700af2facdb53577',embeddings:'c74dee8a22a088143b5ef6b623a688e152b6f9c17c2fc06075266f8fd75ef435',vocabulary:'02f55e5c7a4198bf8d10770102eb1478b5d80690f4c145b82a10b9d9e7d35a4a'});
assert.equal(report.source.labelsSha256,'80a1fc51b252c3ff3ee3f104ab44418d3e1d4d3a2b76f92f2126dc8851daadd2');
const caps=[{size:32,maxWords:23},{size:33,maxWords:24},{size:256,maxWords:163},{size:264,maxWords:168}];assert.deepEqual(report.source.caps,caps);
assert.equal(verifyDescendantFixtureDisjointness(hash),2304);
const fixtures=new Set(),states=new Set(),files={'report.json':expected},genomes=new Map();
for(const profile of ['initial','replication'])for(const seed of descendantConfig(profile).seeds)for(const split of ['selection','holdout'])for(const x of makePublicFixtures(seed,split,split==='selection'?32:64,hash))fixtures.add(x);
for(const seed of Array.from({length:16},(_,i)=>0x4d463d01+i))for(const split of ['selection','holdout'])for(const x of makePublicFixtures(seed,split,split==='selection'?32:64,hash)){assert.ok(!fixtures.has(x));fixtures.add(x);}
assert.equal(fixtures.size,5376);
function genome(id){
 assert.match(id,/^[a-f0-9]{64}$/);
 if(!genomes.has(id)){const name=id+'.genome.json',bytes=read(name),g=JSON.parse(bytes);assert.equal(hash(canonicalJSON(g)),id);files[name]=hash(bytes);genomes.set(id,g);}
 return genomes.get(id);
}
const reference=genome(ledger.candidateId),counts={qualified:0,rejected:0,'no-op':0},uniqueAssessments=new Set();
function gate(c,v){
 assert.equal(c.status,'construction-verified');assert.equal(c.checksumBits,32);assert.deepEqual(c.sizes.map(({size,maxWords})=>({size,maxWords})),caps);
 assert.equal(v.tests,76);assert.equal(v.mutationAccepts,0);assert.ok(Number.isInteger(v.mutations)&&v.mutations>0);
}
assert.deepEqual(report.runs.map(r=>r.seed),config.seeds);
for(const run of report.runs){
 const seed=run.seed,rngSeed=Number.parseInt(hash(config.rngDomain+':'+seed+':rng').slice(0,8),16);
 assert.equal(run.rngSeed,rngSeed);assert.ok(!states.has(rngSeed));states.add(rngSeed);
 for(const [split,n,key] of [['selection',32,'gateFixtureSha256'],['holdout',64,'assessmentFixtureSha256']]){
  const f=makePublicFixtures(seed,split,n,hash);assert.equal(hash(JSON.stringify(f)),run[key]);
  for(const x of f){assert.ok(!fixtures.has(x));fixtures.add(x);}
 }
 gate(run.baselineGate.certificate,run.baselineGate.validation);
 const name='proposals-'+seed+'.json',lockRaw=read(name);files[name]=hash(lockRaw);assert.equal(files[name],run.lockSha256);
 const lock=JSON.parse(lockRaw);assert.deepEqual(lock.map(a=>a.operator),RANK_OPERATORS);assert.deepEqual(run.attempts.map(a=>a.operator),RANK_OPERATORS);
 const unique=new Map();
 for(const [i,a] of run.attempts.entries()){
  const {operator,id,edit,proposal,status,reason,sharedIdentity}=a;
  assert.ok(Object.hasOwn(counts,status));counts[status]++;
  assert.deepEqual(lock[i],{operator,id,edit,proposal,status,...(reason?{reason}:{}),sharedIdentity});
  assert.equal(sharedIdentity,run.attempts.filter(x=>x.id===id).length>1);
  assert.deepEqual(describeRankEdit(reference,genome(id),operator),edit);
  assert.equal(edit===null,id===ledger.candidateId);
  if(edit===null)assert.equal(status,'no-op');else assert.notEqual(status,'no-op');
  if(operator==='rotation')assert.deepEqual(proposal,{status:'rank-rotation'});
  else assert.deepEqual(proposal,{status:'rank-transposition'});
  if(status==='qualified'){
   gate(a.certificate,a.validation);assert.deepEqual(verifyOperatorMapping(a.mapping,64),a.mappingFitness);
   assert.deepEqual(widthDeltas(a.quality,run.baseline),a.qualityDeltaByWidth);
   uniqueAssessments.add(seed+':'+id);
   const assessment={certificate:a.certificate,validation:a.validation,quality:a.quality,mapping:a.mapping,qualityDeltaByWidth:a.qualityDeltaByWidth,mappingFitness:a.mappingFitness};
   if(unique.has(id))assert.deepEqual(unique.get(id),assessment);else unique.set(id,assessment);
  }else{
   assert.ok(reason);for(const k of ['certificate','validation','quality','mapping','qualityDeltaByWidth','mappingFitness'])assert.ok(!Object.hasOwn(a,k));
  }
 }
 const edits=run.attempts.filter(a=>a.edit).map(a=>a.edit);for(const e of edits)for(const k of ['sentence','node','index','wordsBefore'])assert.equal(e[k],edits[0][k]);
 for(const a of run.attempts)for(const b of run.attempts.filter(x=>x.id===a.id))assert.equal(a.status,b.status);
}
assert.equal(fixtures.size,8448);assert.equal(Object.values(counts).reduce((a,b)=>a+b,0),32);
const summary=sparseRankSummary(report.runs);assert.deepEqual(summary.byOperator,report.byOperator);assert.deepEqual(summary.contrasts,report.contrasts);
assert.deepEqual(readdirSync(dir).sort(),Object.keys(files).sort(),'Unexpected or missing artifact members');
const result={schema:'BFL-sparse-rank-preflight/1',reportSha256:expected,counts,uniqueGenomeFiles:genomes.size,uniqueSeedAssessments:uniqueAssessments.size,uniqueAssessmentObservations:128*uniqueAssessments.size,files,limitations:'Artifact identities, edit structure, fixture provenance, locks, stored gates and arithmetic verified. Native codec execution and RNG draws require the deterministic rerun.'};
writeFileSync(out,JSON.stringify(result,null,2)+'\n',{flag:'wx'});console.log(JSON.stringify(result,null,2));
