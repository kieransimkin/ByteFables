import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {join} from 'node:path';
import {createHash} from 'node:crypto';
const [dir,preflight]=process.argv.slice(2);
const hash=x=>createHash('sha256').update(x).digest('hex');
const ledger=JSON.parse(readFileSync(new URL('../../docs/research-paper/one-step-results-v1.json',import.meta.url)));
const raw=readFileSync(join(dir,'report.json')),r=JSON.parse(raw),p=JSON.parse(readFileSync(preflight));
assert.equal(hash(raw),ledger.source.reportSha256);assert.equal(p.reportSha256,ledger.source.reportSha256);
const c=ledger.counts;
for(const k of ['qualified','rejected','no-op'])assert.equal(p.counts[k],c[k]);
for(const k of ['uniqueGenomeFiles','uniqueSeedAssessments','uniqueAssessmentObservations'])assert.equal(p[k],c[k]);
const seen=new Set();let changed=0,shared=0;
const close=(a,b)=>assert.ok(Math.abs(a-b)<1e-12);
for(const [i,run] of r.runs.entries()){
 assert.deepEqual(run.attempts.map(a=>a.operator),ledger.operators);
 if(run.attempts[1].id===run.attempts[2].id)shared++;
 for(const [j,a] of run.attempts.entries()){
  for(const [k,w] of [32,33].entries())close(a.mapping.byWidth[w].meanNormalizedDistance,ledger.seedDistances[i][j*2+k]);
  const key=run.seed+':'+a.id;if(!seen.has(key)){seen.add(key);changed+=a.mapping.observations.filter(x=>!x.exact).length;}
 }
}
assert.equal(changed,c.changedObservations);assert.equal(shared,c.sharedPruningSeeds);
for(const [i,op] of ledger.operators.entries())for(const [j,w] of [32,33].entries()){
 const a=r.byOperator[op].byWidth[w],row=ledger.rows[i];close(a.distance,row.distance[j]);
 for(const [k,g] of ledger.columns.entries())close(a.qualityDelta[g],row.quality[j][k]);
}
for(const row of ledger.contrasts)for(const [j,w] of [32,33].entries()){
 const d=r.contrasts[row.id][w].distance;close(d.mean,row.distance[j]);close(d.min,row.range[j][0]);close(d.max,row.range[j][1]);assert.deepEqual([d.improved,d.unchanged,d.worsened],row.directions[j]);
}
console.log('Verified one-step ledger against report and preflight.');
