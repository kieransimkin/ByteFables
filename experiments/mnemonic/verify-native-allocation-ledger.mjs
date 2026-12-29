import assert from 'node:assert/strict';
import {readFileSync,writeFileSync} from 'node:fs';
import {join} from 'node:path';
import {createHash} from 'node:crypto';
import {analyzeShort,analyzeLong} from './native-allocation-sensitivity.mjs';
const [dir,preflight,profile,out]=process.argv.slice(2);
const l=JSON.parse(readFileSync(new URL('../../docs/research-paper/native-allocation-results-v1.json',import.meta.url))),p=l.panels.find(x=>x.profile===profile);assert.ok(p&&out);
const raw=readFileSync(join(dir,'report.json')),r=JSON.parse(raw),v=JSON.parse(readFileSync(preflight));
assert.equal(createHash('sha256').update(raw).digest('hex'),p.source.reportSha256);assert.equal(v.reportSha256,p.source.reportSha256);
for(const k of ['qualified','rejected','no-op'])assert.equal(v.counts[k],p.counts[k]);
for(const k of ['uniqueGenomeFiles','uniqueQualifiedGenomes','uniqueSeedAssessments','uniqueAssessmentObservations'])assert.equal(v[k],p.counts[k]);
assert.equal(r.runs.length,p.seeds);
const near=(a,b)=>assert.ok(Number.isFinite(a)&&Math.abs(a-b)<1e-12);
const seen=new Set();let changed=0;
for(const run of r.runs)for(const m of run.modes)for(const a of m.attempts)if(a.status==='qualified'&&!seen.has(run.seed+':'+a.id)){
 seen.add(run.seed+':'+a.id);changed+=a.mapping.observations.filter(o=>!o.exact).length;
}
assert.equal(changed,p.counts.changedObservations);
const short=profile==='initial'||profile==='replication';
for(const [i,mode] of l.modes.entries())for(const [j,op] of l.operators.entries())for(const [k,w] of p.widths.entries()){
 const row=short?r.byMode[mode].byOperator[op].byWidth[w]:r.byMode[mode][op].byWidth[w];
 near(short?row.distance:row.meanNormalizedDistance,p.distances[i][j][k]);
 if(short)for(const [g,goal] of l.goals.entries())near(r.baselineQuality[mode][w][goal],p.baselineQuality[i][k][g]);
}
for(const {comparison,directions} of p.contrasts)for(const [i,op] of l.operators.entries())for(const [j,w] of p.widths.entries()){
 const d=short?r.paired[comparison][w].byOperator[op].distance:r.paired[comparison][op][w].distance;
 assert.deepEqual([d.improved,d.unchanged,d.worsened],directions[i][j]);assert.equal(d.eligible,p.seeds);assert.equal(d.missing,0);
}
if(short){
 assert.ok(p.blockMinusDirect264);
 for(const [i,op] of l.operators.entries()){
  const a=r.paired['payload-block-spread-minus-direct'][33].byOperator[op];
  near(a.distance.mean,p.blockMinusDirect264.distance[i]);
  for(const [j,k] of l.goals.entries())near(a.absoluteQualityDelta[k],p.blockMinusDirect264.absoluteQuality[i][j]);
 }
}
const sensitivity=short?analyzeShort(r):analyzeLong(r);
writeFileSync(out,JSON.stringify({schema:'BFL-native-allocation-sensitivity/1',profile,reportSha256:p.source.reportSha256,sensitivity},null,2)+'\n',{flag:'wx'});
console.log('Verified published '+profile+' ledger and descriptive seed sensitivity.');
