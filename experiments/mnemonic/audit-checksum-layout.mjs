// Existing public holdouts only. Crossed rank probes are diagnostics, not codecs.
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {readFileSync,mkdirSync,writeFileSync} from 'node:fs';
import {join} from 'node:path';
import {compileGenome} from './functional-genome.mjs';
import {canonicalJSON} from './functional-ir.mjs';
import {makePublicFixtures} from './matched-fitness-search.mjs';
import {summarize} from './summarize-directed-pruning.mjs';
import {summarizeMapping} from './encoding-stability.mjs';
import {probeRankLayout} from './checksum-layout-probe.mjs';
const [frozen,input,out,expectedReportSha,originalAttribution]=process.argv.slice(2);
assert.ok(frozen&&input&&out&&originalAttribution&&/^[a-f0-9]{64}$/.test(expectedReportSha??''),'Usage: audit-checksum-layout.mjs FROZEN ARTIFACT OUT REPORT_SHA256 ORIGINAL_ATTRIBUTION');
const hash=x=>createHash('sha256').update(x).digest('hex');
const root=join(input,'fitness-results'),raw=readFileSync(join(root,'report.json'));assert.equal(hash(raw),expectedReportSha);
const report=JSON.parse(raw),readGenome=id=>readFileSync(join(root,id+'.genome.json'));
const summary=summarize(report,seed=>readFileSync(join(root,'selection-'+seed+'.json')),readGenome);
const baseRaw=readFileSync(join(frozen,'minimized-mixed.genome.json'));
assert.equal(hash(baseRaw),report.source.frozenFileSha256['minimized-mixed.genome.json']);
const baseGenome=JSON.parse(baseRaw),baseline=compileGenome(baseGenome);assert.equal(baseline.id,report.source.compactId);
const layouts=['prefix','suffix'],factors=['checksumOnly','grammarOnly','both','checksumGivenGrammar','grammarGivenChecksum'],widths=[32,33];
const mean=xs=>{assert.ok(xs.length);return xs.reduce((s,x)=>s+x,0)/xs.length;};
const runs=report.runs.map(run=>{
 const fixtures=makePublicFixtures(run.seed,'holdout',report.config.holdoutPerSize,hash);
 assert.equal(hash(JSON.stringify(fixtures)),run.holdoutFixtureSha256);
 const cache=new Map();
 for(const a of run.arms)for(const f of a.finalists){
  if(cache.has(f.id))continue;
  const g=f.id===baseline.id?baseGenome:JSON.parse(readGenome(f.id));
  assert.equal(canonicalJSON(g.program),canonicalJSON(baseGenome.program),'probe requires identical rank/checksum program');
  const c=f.id===baseline.id?baseline:compileGenome(g);assert.equal(c.id,f.id);
  const observations=fixtures.map((payload,i)=>({bytes:payload.length/2,index:i%report.config.holdoutPerSize,...probeRankLayout(baseline,c,payload)}));
  const byWidth=Object.fromEntries(widths.map(w=>{
   const rows=observations.filter(r=>r.bytes===w);
   assert.equal(rows.length,report.config.holdoutPerSize);
   return [w,{checksumChanged:rows.filter(r=>r.checksumChanged).length,n:rows.length,...Object.fromEntries(layouts.map(l=>[l,Object.fromEntries(factors.map(k=>[k,summarizeMapping(rows.map(r=>r[l][k]))]))]))}];
  }));
  cache.set(f.id,{id:f.id,observations,byWidth});
 }
 const arms=run.arms.map(a=>({policy:a.arm,ids:a.finalists.map(f=>f.id)}));
 return {seed:run.seed,holdoutFixtureSha256:run.holdoutFixtureSha256,arms,genomes:[...cache.values()]};
});
const keys=['changedFraction','meanNormalizedDistance'];
function aggregate(policy,w,novel){
 const active=runs.map(r=>r.arms.find(a=>a.policy===policy).ids.filter(id=>!novel||id!==baseline.id).map(id=>r.genomes.find(g=>g.id===id).byWidth[w])).filter(a=>a.length);
 return {seeds:active.length,slots:active.reduce((s,a)=>s+a.length,0),metrics:active.length?Object.fromEntries(layouts.map(l=>[l,Object.fromEntries(factors.map(f=>[f,Object.fromEntries(keys.map(k=>[k,mean(active.map(a=>mean(a.map(x=>x[l][f][k]))))]))]))])):null};
}
const byPolicy=Object.fromEntries(report.config.policies.map(policy=>[policy,Object.fromEntries(widths.map(w=>[w,{all:aggregate(policy,w,false),nonIncumbent:aggregate(policy,w,true)}]))]));
const oldRaw=readFileSync(originalAttribution);
assert.equal(hash(oldRaw),'e77510771c2fe6b485f4cc787c2b16856fcf5000a781998bc948843beb6738c9');
const old=JSON.parse(oldRaw);assert.equal(old.reportSha256,hash(raw));assert.deepEqual(old.lockSha256,summary.lockSha256);assert.deepEqual(old.genomeSha256,summary.genomeSha256);
assert.equal(old.runs.length,runs.length);
for(const [i,r] of runs.entries()){
 const p=old.runs[i];assert.equal(p.seed,r.seed);assert.equal(p.holdoutFixtureSha256,r.holdoutFixtureSha256);assert.deepEqual(p.arms,r.arms);
 assert.equal(p.genomes.length,r.genomes.length);
 for(const g of r.genomes){const q=p.genomes.find(x=>x.id===g.id);assert.equal(q.observations.length,g.observations.length);for(const [j,o] of g.observations.entries()){const prior=q.observations[j];assert.equal(prior.bytes,o.bytes);assert.equal(prior.index,o.index);assert.equal(prior.checksumChanged,o.checksumChanged);for(const k of factors)assert.deepEqual(prior[k],o.prefix[k]);}}
}
const result={schema:'BFL-checksum-layout-probe/1',profile:report.profile,originalAttributionSha256:hash(oldRaw),reportSha256:hash(raw),lockSha256:summary.lockSha256,genomeSha256:summary.genomeSha256,runs,byPolicy,limitations:'Diagnostic checksum prefix versus suffix with identical native 32-bit genome-bound tags and rank mapping. All probes checked by rank inverse; only native prefix encodings decoded. No suffix codec, security certificate, compatibility, model promotion or human-memory claim.'};
mkdirSync(out,{recursive:true});writeFileSync(join(out,'checksum-layout.json'),JSON.stringify(result,null,2)+'\n',{flag:'wx'});
console.log(JSON.stringify({profile:result.profile,byPolicy},null,2));
