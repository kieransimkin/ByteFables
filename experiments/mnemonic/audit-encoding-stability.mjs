// Compare frozen and finalist encodings of the exact original held-out payloads.
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {readFileSync,mkdirSync,writeFileSync} from 'node:fs';
import {join} from 'node:path';
import {compileGenome} from './functional-genome.mjs';
import {makePublicFixtures} from './matched-fitness-search.mjs';
import {summarize} from './summarize-directed-pruning.mjs';
import {compareEncodings,summarizeMapping,decomposeMapping,aggregateMapping} from './encoding-stability.mjs';
const [frozen,input,out,expectedReportSha]=process.argv.slice(2);
assert.ok(frozen&&input&&out&&/^[0-9a-f]{64}$/.test(expectedReportSha??''),'Usage: audit-encoding-stability.mjs FROZEN ARTIFACT OUT REPORT_SHA256');
const hash=x=>createHash('sha256').update(x).digest('hex');
const checked=(path,digest)=>{const b=readFileSync(path);assert.equal(hash(b),digest,'Pinned file mismatch: '+path);return b;};
const root=join(input,'fitness-results'),raw=checked(join(root,'report.json'),expectedReportSha),report=JSON.parse(raw);
const loadGenome=id=>readFileSync(join(root,id+'.genome.json'));
const summary=summarize(report,seed=>readFileSync(join(root,'selection-'+seed+'.json')),loadGenome);
const baseline=compileGenome(JSON.parse(checked(join(frozen,'minimized-mixed.genome.json'),report.source.frozenFileSha256['minimized-mixed.genome.json'])));
assert.equal(baseline.id,report.source.compactId);
const encode=(codec,payload)=>{
 const r=codec.run('encode',[payload]).value;assert.equal(r.tag,'some');
 const d=codec.run('decode',[r.value]).value;assert.equal(d.tag,'some');assert.equal(d.value,payload);
 return r.value;
};
const widths=[32,33],mean=a=>a.reduce((s,x)=>s+x,0)/a.length;
const keys=['changedFraction','meanNormalizedDistance'];
const runs=report.runs.map(run=>{
 const fixtures=makePublicFixtures(run.seed,'holdout',report.config.holdoutPerSize,hash);
 assert.equal(hash(JSON.stringify(fixtures)),run.holdoutFixtureSha256);
 const reference=fixtures.map(x=>encode(baseline,x)),cache=new Map();
 const arms=run.arms.map(arm=>{
  const finalists=arm.finalists.map(f=>{
   if(!cache.has(f.id)){
    const codec=f.id===baseline.id?baseline:compileGenome(JSON.parse(loadGenome(f.id)));assert.equal(codec.id,f.id);
    const observations=fixtures.map((payload,i)=>({bytes:payload.length/2,index:i%report.config.holdoutPerSize,...compareEncodings(reference[i],encode(codec,payload))}));
    cache.set(f.id,{id:f.id,observations,byWidth:Object.fromEntries(widths.map(w=>[w,summarizeMapping(observations.filter(r=>r.bytes===w))]))});
   }
   return cache.get(f.id);
  });
  return {policy:arm.arm,finalists:finalists.map(f=>f.id),decomposition:Object.fromEntries(widths.map(w=>[w,decomposeMapping(finalists,baseline.id,w)])),meanByWidth:Object.fromEntries(widths.map(w=>[w,Object.fromEntries(keys.map(k=>[k,mean(finalists.map(f=>f.byWidth[w][k]))]))]))};
 });
 return {seed:run.seed,holdoutFixtureSha256:run.holdoutFixtureSha256,arms,genomes:[...cache.values()]};
});
const byPolicy=Object.fromEntries(report.config.policies.map(policy=>[policy,Object.fromEntries(widths.map(w=>[w,Object.fromEntries(keys.map(k=>[k,mean(runs.map(r=>r.arms.find(a=>a.policy===policy).meanByWidth[w][k]))]))]))]));
const decompositionByPolicy=Object.fromEntries(report.config.policies.map(policy=>[policy,Object.fromEntries(widths.map(w=>[w,aggregateMapping(runs.map(r=>r.arms.find(a=>a.policy===policy).decomposition[w]))]))]));
const result={schema:'BFL-encoding-stability-audit/1',profile:report.profile,reportSha256:hash(raw),lockSha256:summary.lockSha256,genomeSha256:summary.genomeSha256,fixturesPerWidth:report.config.holdoutPerSize,runs,byPolicy,decompositionByPolicy,limitations:'Same-payload frozen-versus-finalist output comparison. Exact string change and whitespace-token edit distance, not cross-codec decoding compatibility or semantic equivalence. Mean actual locked slots per seed then equally weighted seeds. Incumbent slots contribute zero change; conditional summaries exclude incumbents and omit seeds with empty denominators, which are counted explicitly. No new fixtures, ranking or model promotion.'};
mkdirSync(out,{recursive:true});writeFileSync(join(out,'encoding-stability.json'),JSON.stringify(result,null,2)+'\n',{flag:'wx'});
console.log(JSON.stringify({profile:result.profile,byPolicy},null,2));
