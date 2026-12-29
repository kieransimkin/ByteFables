import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {join} from 'node:path';
import {createHash} from 'node:crypto';
const [dir,preflight]=process.argv.slice(2);
const ledger=JSON.parse(readFileSync(new URL('../../docs/research-paper/sparse-rank-results-v1.json',import.meta.url)));
const raw=readFileSync(join(dir,'report.json')),r=JSON.parse(raw),p=JSON.parse(readFileSync(preflight));
assert.equal(createHash('sha256').update(raw).digest('hex'),ledger.source.reportSha256);assert.equal(p.reportSha256,ledger.source.reportSha256);
const c=ledger.counts;
for(const k of ['qualified','rejected','no-op'])assert.equal(p.counts[k],c[k]);
for(const k of ['uniqueGenomeFiles','uniqueSeedAssessments','uniqueAssessmentObservations'])assert.equal(p[k],c[k]);
const close=(a,b)=>assert.ok(Math.abs(a-b)<1e-12),seen=new Set();let changed=0,shared=0;
assert.equal(r.runs.length,ledger.seedRows.length);
for(const [i,run] of r.runs.entries()){
 const row=ledger.seedRows[i];assert.equal(run.seed,row.seed);assert.equal(run.attempts[0].edit.changedRanks,row.rotationRanks);assert.equal(run.attempts[1].edit.changedRanks,2);
 assert.deepEqual(run.attempts.map(a=>a.operator),ledger.operators);
 if(run.attempts[0].id===run.attempts[1].id)shared++;
 for(const [j,a] of run.attempts.entries()){
  for(const [k,w] of [32,33].entries())close(a.mapping.byWidth[w].meanNormalizedDistance,row.distance[j*2+k]);
  const key=run.seed+':'+a.id;if(!seen.has(key)){seen.add(key);changed+=a.mapping.observations.filter(o=>!o.exact).length;}
 }
}
assert.equal(changed,c.changedObservations);assert.equal(shared,c.sharedSeeds);
for(const [i,op] of ledger.operators.entries()){
 close(r.byOperator[op].meanChangedRanks,ledger.meanChangedRanks[i]);
 for(const [j,w] of [32,33].entries()){
  const a=r.byOperator[op].byWidth[w],row=ledger.rows[i];close(a.distance,row.distance[j]);
  for(const [k,g] of ledger.columns.entries())close(a.qualityDelta[g],row.quality[j][k]);
 }
}
for(const row of ledger.contrasts){
 const d=r.contrasts[row.bits/8].distance;
 for(const k of ['mean','median','min','max'])close(d[k],row[k]);
 assert.deepEqual([d.improved,d.unchanged,d.worsened],row.directions);
}
console.log('Verified sparse-rank ledger against pinned report and preflight.');
