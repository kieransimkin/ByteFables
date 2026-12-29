// Long-width stability only. All inputs are public synthetic payloads.
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {readFileSync,mkdirSync,writeFileSync} from 'node:fs';
import {join} from 'node:path';
import {canonicalJSON} from './functional-ir.mjs';
import {compileGenome,validateCandidate,syntheticFixtures} from './functional-genome.mjs';
import {verifyConstruction} from './functional-certificate.mjs';
import {rotateWordRanks} from './constructive-search.mjs';
import {randomSource} from './evolve-functional.mjs';
import {transposeWordRanks,describeRankEdit} from './sparse-rank-operators.mjs';
import {makePayloadBlockCandidate} from './payload-block-candidate.mjs';
import {longConfig,longFixtures,longMapping,longSummary} from './native-long-width.mjs';
const [input,out]=process.argv.slice(2);assert.ok(input&&out,'Usage: pilot-native-long-width.mjs BLOCK_QUALIFICATION OUT');
const hash=x=>createHash('sha256').update(x).digest('hex'),read=n=>readFileSync(join(input,n));
const ledger=JSON.parse(readFileSync(new URL('../../docs/research-paper/native-payload-block-qualification-results-v1.json',import.meta.url)));
const raw=read('report.json');assert.equal(hash(raw),ledger.source.reportSha256);
assert.equal(hash(read('lock.json')),ledger.source.lockSha256);
const config=longConfig(),refModels=ledger.models.map(m=>{
 const bytes=read(m.id+'.genome.json');assert.equal(hash(bytes),m.fileSha256);
 const genome=JSON.parse(bytes);assert.equal(hash(canonicalJSON(genome)),m.id);return {mode:m.mode,id:m.id,genome};
});
assert.deepEqual(refModels.map(r=>r.mode),config.modes);
for(const r of refModels.slice(1))assert.deepEqual(r.genome,makePayloadBlockCandidate(refModels[0].genome,r.mode));
const caps=[23,24,163,168],boundaries=syntheticFixtures(0),seen=new Set(boundaries);
for(const size of ledger.widths)for(let i=0;i<16;i++){
 const x=Array.from({length:Math.ceil(size/32)},(_,j)=>hash('BFL-native-payload-block-qualification/1:'+size+':'+i+':'+j)).join('').slice(0,size*2);
 assert.ok(!seen.has(x));seen.add(x);
}
const rngSeed=seed=>Number.parseInt(hash(config.rngDomain+':'+seed+':rng').slice(0,8),16);
assert.equal(new Set(config.seeds.map(rngSeed)).size,8);
for(const seed of config.seeds)for(const split of ['gate','assessment'])for(const x of longFixtures(seed,split,split==='gate'?8:16,hash)){assert.ok(!seen.has(x));seen.add(x);}
assert.equal(seen.size,460);
mkdirSync(out,{recursive:true});const stored=new Set(),runs=[];
function store(id,g){
 if(stored.has(id))return;
 assert.equal(hash(canonicalJSON(g)),id);
 writeFileSync(join(out,id+'.genome.json'),JSON.stringify(g,null,2)+'\n',{flag:'wx'});stored.add(id);
}
function gate(g,fixtures){
 const certificate=verifyConstruction(g);assert.equal(certificate.status,'construction-verified');assert.equal(certificate.checksumBits,32);assert.deepEqual(certificate.sizes.map(r=>r.maxWords),caps);
 const v=validateCandidate(g,{fixtures});assert.equal(v.status,'tested',v.reason);assert.equal(v.tests,28);assert.equal(v.mutationAccepts,0);
 return {certificate,validation:{tests:v.tests,mutations:v.mutations,mutationAccepts:v.mutationAccepts}};
}
function texts(g,fixtures){
 const c=compileGenome(g);
 return fixtures.map(x=>{
  const r=c.run('encode',[x]).value;assert.equal(r.tag,'some');
  assert.deepEqual(c.run('decode',[r.value]).value,{tag:'some',value:x});return r.value;
 });
}
for(const r of refModels)store(r.id,r.genome);
for(const seed of config.seeds){
 const selection=longFixtures(seed,'gate',8,hash),assessment=longFixtures(seed,'assessment',16,hash),fixtures=[...boundaries,...selection];
 const panels=refModels.map(ref=>{
  const baselineGate=gate(ref.genome,fixtures),cache=new Map(),candidates=[];
  for(const operator of config.operators){
   const rng=randomSource(rngSeed(seed)),g=operator==='rotation'?rotateWordRanks(ref.genome,rng):transposeWordRanks(ref.genome,rng),id=hash(canonicalJSON(g)),edit=describeRankEdit(ref.genome,g,operator);
   assert.equal(hash(canonicalJSON(ref.genome)),ref.id);assert.equal(edit===null,id===ref.id);
   let result;
   if(!edit)result={status:'no-op',reason:'No changed edge'};
   else if(cache.has(id))result=cache.get(id);
   else {try{result={status:'qualified',...gate(g,fixtures)};}catch(e){result={status:'rejected',reason:String(e.message).slice(0,240)};}cache.set(id,result);}
   store(id,g);candidates.push({operator,id,edit,genome:g,...result});
  }
  const edits=candidates.filter(c=>c.edit).map(c=>c.edit);
  for(const e of edits)for(const k of ['sentence','node','index','wordsBefore'])assert.equal(e[k],edits[0][k]);
  const locked=candidates.map(({operator,id,edit,status,reason})=>({operator,id,edit,status,...(reason?{reason}:{}),sharedIdentity:candidates.filter(c=>c.id===id).length>1}));
  return {ref,baselineGate,candidates,locked};
 });
 for(const p of panels)for(const [i,c] of p.candidates.entries()){
  assert.deepEqual(c.edit,panels[0].candidates[i].edit);
  assert.equal(canonicalJSON(c.genome.resources),canonicalJSON(panels[0].candidates[i].genome.resources));
 }
 const lock=panels.map(p=>({mode:p.ref.mode,referenceId:p.ref.id,attempts:p.locked})),lockPath=join(out,'proposals-'+seed+'.json');
 writeFileSync(lockPath,JSON.stringify(lock,null,2)+'\n',{flag:'wx'});
 const modes=panels.map(({ref,baselineGate,candidates,locked})=>{
  const baseline=texts(ref.genome,assessment),held=new Map();
  return {mode:ref.mode,referenceId:ref.id,baselineGate,attempts:candidates.map((c,i)=>{
   const row=locked[i];if(c.status!=='qualified')return row;
   if(!held.has(c.id))held.set(c.id,longMapping(assessment,baseline,texts(c.genome,assessment)));
   return {...row,certificate:c.certificate,validation:c.validation,mapping:held.get(c.id)};
  })};
 });
 runs.push({seed,rngSeed:rngSeed(seed),gateFixtureSha256:hash(JSON.stringify(selection)),assessmentFixtureSha256:hash(JSON.stringify(assessment)),lockSha256:hash(readFileSync(lockPath)),modes});
 console.log('Completed long-width seed '+seed);
}
const report={schema:'BFL-native-long-width/1',config,source:{qualificationReportSha256:ledger.source.reportSha256,references:refModels.map(({mode,id})=>({mode,id}))},runs,...longSummary(runs),limitations:'Independent long-width panel; all qualified outputs recovered exactly. No quality scoring or selection; finite gates and descriptive mapping distances do not establish universal corruption detection, compatibility or human recall.'};
writeFileSync(join(out,'report.json'),JSON.stringify(report,null,2)+'\n',{flag:'wx'});
console.log(JSON.stringify(report.byMode,null,2));
