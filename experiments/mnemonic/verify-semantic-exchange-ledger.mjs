import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {join} from 'node:path';
import {createHash} from 'node:crypto';
const [dir,preflight]=process.argv.slice(2),l=JSON.parse(readFileSync(new URL('../../docs/research-paper/semantic-exchange-results-v1.json',import.meta.url)));
const raw=readFileSync(join(dir,'report.json')),r=JSON.parse(raw),v=JSON.parse(readFileSync(preflight));
assert.equal(createHash('sha256').update(raw).digest('hex'),l.source.reportSha256);assert.equal(v.reportSha256,l.source.reportSha256);
for(const k of ['qualified','rejected','no-op'])assert.equal(v.counts[k],l.counts[k]);
for(const k of ['uniqueGenomeFiles','uniqueQualifiedGenomes','uniqueSeedAssessments','uniqueAssessmentObservations'])assert.equal(v[k],l.counts[k]);
assert.equal(r.source.eligiblePairs,l.counts.eligiblePairs);assert.deepEqual(r.config.operators,l.operators);
const near=(a,b)=>assert.ok(Number.isFinite(a)&&Math.abs(a-b)<1e-12);
const seen=new Set();let changed=0,shared=0;
for(const run of r.runs){if(run.attempts[0].id===run.attempts[1].id)shared++;for(const a of run.attempts)if(a.status==='qualified'&&!seen.has(run.seed+':'+a.id)){
 seen.add(run.seed+':'+a.id);changed+=a.mapping.observations.filter(o=>!o.exact).length;
}}
assert.equal(shared,l.counts.sharedSeeds);assert.equal(changed,l.counts.changedObservations);
for(const [i,op] of l.operators.entries()){
 near(r.byOperator[op].meanSampledGain,l.meanSampledGain[i]);
 for(const [j,w] of l.widths.entries()){
  const x=r.byOperator[op].byWidth[w];near(x.distance,l.distances[i][j]);for(const [k,g] of l.goals.entries())near(x.qualityDelta[g],l.qualityDelta[i][j][k]);
 }
}
for(const p of l.contrasts){
 const c=r.contrasts[p.width];near(c.distance.mean,p.distance);
 assert.deepEqual([c.distance.improved,c.distance.unchanged,c.distance.worsened],p.directions);assert.equal(c.distance.eligible,16);assert.equal(c.distance.missing,0);
 for(const [k,g] of l.goals.entries())near(c.qualityDelta[g],p.qualityDelta[k]);
 const vals=c.pairs.map(x=>x.qualityDelta.semanticDistinctiveness);assert.deepEqual([vals.filter(x=>x>1e-12).length,vals.filter(x=>Math.abs(x)<=1e-12).length,vals.filter(x=>x< -1e-12).length],p.semanticDirections);
}
console.log('Verified semantic exchange publication ledger.');
