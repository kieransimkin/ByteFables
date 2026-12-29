import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {join} from 'node:path';
import {createHash} from 'node:crypto';
const [dir,preflight]=process.argv.slice(2),l=JSON.parse(readFileSync(new URL('../../docs/research-paper/story-selection-results-v1.json',import.meta.url)));
const raw=readFileSync(join(dir,'report.json')),r=JSON.parse(raw),p=JSON.parse(readFileSync(preflight));
assert.equal(createHash('sha256').update(raw).digest('hex'),l.source.reportSha256);assert.equal(p.reportSha256,l.source.reportSha256);
for(const k of ['qualified','rejected'])assert.equal(p.counts[k],l.counts[k]);
assert.equal(p.selectedCounts.qualified,l.counts.selectedQualified);assert.equal(p.selectedCounts.missing,l.counts.selectedMissing);
for(const k of ['uniqueGenomeFiles','uniqueQualifiedGenomes','uniqueSeedDevelopment','uniqueDevelopmentObservations','uniqueSeedAssessments','uniqueAssessmentObservations'])assert.equal(p[k],l.counts[k]);
assert.equal(r.runs.length,l.seeds);assert.deepEqual(r.config.arms,l.arms);
const seen=new Set();let changed=0;
for(const run of r.runs)for(const a of run.attempts)if(a.status==='qualified'&&!seen.has(run.seed+':'+a.id)){
 seen.add(run.seed+':'+a.id);changed+=a.mapping.observations.filter(o=>!o.exact).length;
}
assert.equal(changed,l.counts.changedObservations);
const near=(a,b)=>assert.ok(Number.isFinite(a)&&Math.abs(a-b)<1e-12);
for(const [i,arm] of l.arms.entries())for(const [j,w] of l.widths.entries()){
 const x=r.byArm[arm].byWidth[w];near(x.distance,l.distance[i][j]);near(x.developmentSemanticDelta,l.development[i][j]);near(x.holdoutMinusDevelopment,l.qualityDelta[i][j][2]-l.development[i][j]);
 for(const [k,g] of l.goals.entries())near(x.qualityDelta[g],l.qualityDelta[i][j][k]);
}
for(const c of l.contrasts)for(const [j,w] of l.widths.entries()){
 const x=r.paired[c.comparison][w],d=x.distance;near(d.mean,c.distance[j]);assert.equal(d.eligible,l.seeds);assert.equal(d.missing,0);assert.deepEqual([d.improved,d.unchanged,d.worsened],c.distanceDirections[j]);
 for(const [k,g] of l.goals.entries())near(x.qualityDelta[g],c.qualityDelta[j][k]);
 const a=x.pairs.map(p=>p.qualityDelta.semanticDistinctiveness);
 assert.deepEqual([a.filter(v=>v>1e-12).length,a.filter(v=>Math.abs(v)<=1e-12).length,a.filter(v=>v< -1e-12).length],c.semanticDirections[j]);
}
console.log('Verified story selection publication ledger.');
