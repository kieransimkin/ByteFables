// Artifact-only verification: does not repeat native encoding or qualification.
import assert from 'node:assert/strict';
import {readFileSync,readdirSync,writeFileSync} from 'node:fs';
import {join} from 'node:path';
import {createHash} from 'node:crypto';
import {canonicalJSON} from './functional-ir.mjs';
import {RANK_OPERATORS,describeRankEdit,transposeWordRanks} from './sparse-rank-operators.mjs';
import {MODES} from './native-allocation-summary.mjs';
import {longConfig,longFixtures,longSummary} from './native-long-width.mjs';
import {rotateWordRanks} from './constructive-search.mjs';
import {randomSource} from './evolve-functional.mjs';
import {syntheticFixtures,SIZES} from './functional-genome.mjs';
import {makePayloadBlockCandidate} from './payload-block-candidate.mjs';
import {verifyConstruction} from './functional-certificate.mjs';
import {verifyLongMapping} from './verify-long-width-mapping.mjs';
const [dir,expected,out]=process.argv.slice(2);
assert.ok(dir&&out&&/^[a-f0-9]{64}$/.test(expected??''),'Usage: verify-native-long-width-artifact.mjs ARTIFACT REPORT_SHA256 OUTPUT');
const hash=x=>createHash('sha256').update(x).digest('hex');
const read=name=>readFileSync(join(dir,name)),raw=read('report.json');
assert.equal(hash(raw),expected);
const report=JSON.parse(raw);
const blocks=JSON.parse(readFileSync(new URL('../../docs/research-paper/native-payload-block-qualification-results-v1.json',import.meta.url)));
const config=longConfig();
assert.equal(report.schema,'BFL-native-long-width/1');assert.deepEqual(report.config,config);
assert.deepEqual(report.source,{qualificationReportSha256:blocks.source.reportSha256,references:blocks.models.map(({mode,id})=>({mode,id}))});
const caps=[{size:32,maxWords:23},{size:33,maxWords:24},{size:256,maxWords:163},{size:264,maxWords:168}];
const fixtures=new Set(),states=new Set(),files={'report.json':expected},genomes=new Map();
const qualificationFixtures=[...syntheticFixtures(0),...SIZES.flatMap(size=>Array.from({length:16},(_,i)=>Array.from({length:Math.ceil(size/32)},(_,j)=>hash('BFL-native-payload-block-qualification/1:'+size+':'+i+':'+j)).join('').slice(0,2*size)))];
assert.equal(hash(JSON.stringify(qualificationFixtures)),blocks.fixtureSha256);
for(const x of qualificationFixtures){assert.ok(!fixtures.has(x));fixtures.add(x);}
assert.equal(fixtures.size,76);
function genome(id){
 assert.match(id,/^[a-f0-9]{64}$/);
 if(!genomes.has(id)){const name=id+'.genome.json',bytes=read(name),g=JSON.parse(bytes);assert.equal(hash(canonicalJSON(g)),id);files[name]=hash(bytes);genomes.set(id,g);}
 return genomes.get(id);
}
const refs=blocks.models.map(m=>({...m,genome:genome(m.id)}));
for(const [i,m] of refs.entries()){
 assert.equal(files[m.id+'.genome.json'],m.fileSha256);
 if(i)assert.deepEqual(m.genome,makePayloadBlockCandidate(refs[0].genome,m.mode));
}
const counts={qualified:0,rejected:0,'no-op':0},uniqueAssessments=new Set(),uniqueQualified=new Set(),certificates=new Map();
function gate(id,c,v){
 assert.equal(c.status,'construction-verified');assert.equal(c.checksumBits,32);assert.deepEqual(c.sizes.map(({size,maxWords})=>({size,maxWords})),caps);
 assert.equal(v.tests,28);assert.equal(v.mutationAccepts,0);assert.ok(Number.isInteger(v.mutations)&&v.mutations>0);
 if(!certificates.has(id))certificates.set(id,verifyConstruction(genome(id)));
 assert.deepEqual(c,certificates.get(id));
}
assert.deepEqual(report.runs.map(r=>r.seed),config.seeds);
for(const run of report.runs){
 const seed=run.seed,rngSeed=Number.parseInt(hash(config.rngDomain+':'+seed+':rng').slice(0,8),16);
 assert.equal(run.rngSeed,rngSeed);assert.ok(!states.has(rngSeed));states.add(rngSeed);
 for(const [split,n,key] of [['gate',8,'gateFixtureSha256'],['assessment',16,'assessmentFixtureSha256']]){
  const f=longFixtures(seed,split,n,hash);assert.equal(hash(JSON.stringify(f)),run[key]);
  for(const x of f){assert.ok(!fixtures.has(x));fixtures.add(x);}
 }
 const name='proposals-'+seed+'.json',lockRaw=read(name);files[name]=hash(lockRaw);assert.equal(files[name],run.lockSha256);
 const lock=JSON.parse(lockRaw);assert.deepEqual(lock.map(m=>m.mode),MODES);assert.deepEqual(run.modes.map(m=>m.mode),MODES);
 for(const [j,m] of run.modes.entries()){
  const ref=refs[j],l=lock[j];assert.equal(m.referenceId,ref.id);assert.equal(l.referenceId,ref.id);
  gate(ref.id,m.baselineGate.certificate,m.baselineGate.validation);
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
    gate(id,a.certificate,a.validation);verifyLongMapping(a.mapping,16);
    uniqueAssessments.add(seed+':'+id);uniqueQualified.add(id);
    const assessment={certificate:a.certificate,validation:a.validation,mapping:a.mapping};
    if(unique.has(id))assert.deepEqual(unique.get(id),assessment);else unique.set(id,assessment);
   }else{
    assert.ok(reason);for(const k of ['certificate','validation','mapping'])assert.ok(!Object.hasOwn(a,k));
   }
  }
  const edits=m.attempts.filter(a=>a.edit).map(a=>a.edit);for(const e of edits)for(const k of ['sentence','node','index','wordsBefore'])assert.equal(e[k],edits[0][k]);
  for(const a of m.attempts)for(const b of m.attempts.filter(x=>x.id===a.id))assert.equal(a.status,b.status);
 }
}
assert.equal(fixtures.size,460);assert.equal(Object.values(counts).reduce((a,b)=>a+b,0),48);
const summary=longSummary(report.runs);
for(const k of ['byMode','paired'])assert.deepEqual(summary[k],report[k]);
assert.deepEqual(readdirSync(dir).sort(),Object.keys(files).sort(),'Unexpected or missing artifact members');
const result={schema:'BFL-native-long-width-preflight/1',reportSha256:expected,counts,uniqueGenomeFiles:genomes.size,uniqueQualifiedGenomes:uniqueQualified.size,uniqueSeedAssessments:uniqueAssessments.size,uniqueAssessmentObservations:32*uniqueAssessments.size,files,limitations:'Artifact identities, deterministic proposals, construction certificates, fixture provenance, locks, stored finite gates and arithmetic verified. Native encoding and finite mutation trials require the deterministic rerun.'};
writeFileSync(out,JSON.stringify(result,null,2)+'\n',{flag:'wx'});console.log(JSON.stringify(result,null,2));
