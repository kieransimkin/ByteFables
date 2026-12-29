// Analyze only locked public assessment fixtures from completed operator panels.
import assert from 'node:assert/strict';
import {readFileSync,mkdirSync,writeFileSync} from 'node:fs';
import {join} from 'node:path';
import {createHash} from 'node:crypto';
import {compileGenome} from './functional-genome.mjs';
import {canonicalJSON} from './functional-ir.mjs';
import {makePublicFixtures} from './matched-fitness-search.mjs';
import {summarizeMapping} from './encoding-stability.mjs';
import {RANK_OPERATORS,describeRankEdit} from './sparse-rank-operators.mjs';
import {probeRankAllocation,FACTORS,ALLOCATIONS} from './checksum-rank-blocks.mjs';
import {pairedEffects} from './descendant-replication-effects.mjs';
const [dir,out,expected]=process.argv.slice(2);
assert.ok(dir&&out&&/^[a-f0-9]{64}$/.test(expected??''),'Usage: audit-checksum-rank-blocks.mjs ARTIFACT OUT REPORT_SHA256');
const hash=x=>createHash('sha256').update(x).digest('hex'),read=n=>readFileSync(join(dir,n));
const raw=read('report.json');assert.equal(hash(raw),expected);
const report=JSON.parse(raw),operators=RANK_OPERATORS,describe=describeRankEdit;
const domain='BFL-sparse-rank-operators/1';
const seeds=Array.from({length:16},(_,i)=>0x4d463e01+i);
assert.equal(report.schema,domain);
assert.deepEqual(report.config,{seeds,operators:[...operators],gatePerSize:32,assessmentPerSize:64,rngDomain:domain});
assert.deepEqual(report.runs.map(r=>r.seed),seeds);
const ledger=JSON.parse(readFileSync(new URL('../../docs/research-paper/suffix-qualification-results-v1.json',import.meta.url)));
assert.equal(report.source.referenceId,ledger.candidateId);
assert.equal(report.source.qualificationReportSha256,ledger.source.reportSha256);
assert.equal(report.source.referenceFileSha256,ledger.source.candidateFileSha256);
const genomeSha256={},lockSha256={},genomes=new Map();
function genome(id){
 assert.match(id,/^[a-f0-9]{64}$/);
 if(!genomes.has(id)){
  const bytes=read(id+'.genome.json'),g=JSON.parse(bytes);assert.equal(hash(canonicalJSON(g)),id);genomeSha256[id]=hash(bytes);genomes.set(id,g);
 }
 return genomes.get(id);
}
const ref=genome(ledger.candidateId),base=compileGenome(ref);
assert.equal(base.id,ledger.candidateId);
const counts={qualified:0,rejected:0,'no-op':0},runs=[];
for(const run of report.runs){
 const seed=run.seed,fixtures=makePublicFixtures(seed,'holdout',64,hash);
 assert.equal(hash(JSON.stringify(fixtures)),run.assessmentFixtureSha256);
 assert.equal(hash(JSON.stringify(makePublicFixtures(seed,'selection',32,hash))),run.gateFixtureSha256);
 assert.equal(run.rngSeed,Number.parseInt(hash(domain+':'+seed+':rng').slice(0,8),16));
 const lockRaw=read('proposals-'+seed+'.json');assert.equal(hash(lockRaw),run.lockSha256);lockSha256[seed]=hash(lockRaw);
 const lock=JSON.parse(lockRaw);assert.deepEqual(run.attempts.map(a=>a.operator),operators);assert.equal(lock.length,operators.length);
 const cache=new Map(),slots=[];
 for(const [i,a] of run.attempts.entries()){
  const {operator,id,edit,proposal,status,reason,sharedIdentity}=a;
  assert.deepEqual(lock[i],{operator,id,edit,proposal,status,...(reason?{reason}:{}),sharedIdentity});
  assert.ok(Object.hasOwn(counts,status));counts[status]++;
  assert.equal(sharedIdentity,run.attempts.filter(x=>x.id===id).length>1);
  const g=genome(id);assert.deepEqual(describe(ref,g,operator),edit);
  assert.equal(canonicalJSON(g.program),canonicalJSON(ref.program));
  slots.push({operator,id,status});
  if(status!=='qualified')continue;
  assert.equal(a.certificate.checksumBits,32);assert.equal(a.validation.mutationAccepts,0);
  if(!cache.has(id)){
   const c=compileGenome(g);assert.equal(c.id,id);
   const observations=fixtures.map((payload,j)=>({bytes:payload.length/2,index:j%64,...probeRankAllocation(base,c,payload)}));
   const byWidth=Object.fromEntries([32,33].map(w=>{
    const rows=observations.filter(o=>o.bytes===w);
    assert.equal(rows.length,64);
    return [w,{n:rows.length,checksumChanged:rows.filter(o=>o.checksumChanged).length,allocations:Object.fromEntries(ALLOCATIONS.map(mode=>[mode,Object.fromEntries(FACTORS.map(k=>[k,summarizeMapping(rows.map(o=>o[mode][k]))]))]))}];
   }));
   cache.set(id,{id,observations,byWidth});
  }
  const result=cache.get(id);
  // Every native 'both' record must equal the existing locked assessment.
  assert.deepEqual(result.observations.map(o=>({bytes:o.bytes,index:o.index,...o['native-spread'].both})),a.mapping.observations);
  for(const w of [32,33])assert.deepEqual(result.byWidth[w].allocations['native-spread'].both,a.mapping.byWidth[w]);
 }
 const edits=run.attempts.filter(a=>a.edit).map(a=>a.edit);
 for(const e of edits)for(const k of ['sentence','node','index','wordsBefore'])assert.equal(e[k],edits[0][k]);
 runs.push({seed,assessmentFixtureSha256:run.assessmentFixtureSha256,slots,genomes:[...cache.values()]});
 console.log('Reproduced native and crossed ranks for seed '+seed);
}
const mean=xs=>xs.length?xs.reduce((s,x)=>s+x,0)/xs.length:null;
const get=(r,op,w)=>{const slot=r.slots.find(s=>s.operator===op);return slot.status==='qualified'?r.genomes.find(g=>g.id===slot.id).byWidth[w]:null;};
const byOperator=Object.fromEntries(operators.map(op=>[op,Object.fromEntries([32,33].map(w=>{
 const rows=runs.map(r=>get(r,op,w)).filter(x=>x!==null);
 return [w,{eligibleSeeds:rows.length,missingSeeds:runs.length-rows.length,checksumChanged:rows.reduce((s,x)=>s+x.checksumChanged,0),observations:rows.reduce((s,x)=>s+x.n,0),allocations:Object.fromEntries(ALLOCATIONS.map(mode=>[mode,Object.fromEntries(FACTORS.map(k=>[k,{changedFraction:mean(rows.map(x=>x.allocations[mode][k].changedFraction)),meanNormalizedDistance:mean(rows.map(x=>x.allocations[mode][k].meanNormalizedDistance))}]))]))}];
}))]));
const paired=Object.fromEntries(operators.map(op=>[op,Object.fromEntries([32,33].map(w=>[w,Object.fromEntries(ALLOCATIONS.slice(1).map(mode=>[mode,Object.fromEntries(FACTORS.map(k=>[k,pairedEffects(runs.map(r=>{
 const a=get(r,op,w);return a?a.allocations[mode][k].meanNormalizedDistance-a.allocations['native-spread'][k].meanNormalizedDistance:null;
}))]))]))]))]));
const result={schema:'BFL-checksum-rank-blocks/1',reportSha256:hash(raw),lockSha256,genomeSha256,counts,uniqueSeedGenomes:runs.reduce((s,r)=>s+r.genomes.length,0),uniqueObservations:runs.reduce((s,r)=>s+r.genomes.length*128,0),allocations:[...ALLOCATIONS],runs,byOperator,paired,limitations:'Read-only diagnostic of alternative reversible frame-rank allocations on existing native tag values. Alternative strings are not native encodings and are not decoded or stored. Direct allocation may concentrate payloads in a small initial rank interval. No new codec, checksum change, quality measurement, selection, promotion, security, compatibility or human-memory claim.'};
mkdirSync(out,{recursive:true});writeFileSync(join(out,'rank-blocks.json'),JSON.stringify(result,null,2)+'\n',{flag:'wx'});console.log(JSON.stringify({counts,byOperator,paired},null,2));
