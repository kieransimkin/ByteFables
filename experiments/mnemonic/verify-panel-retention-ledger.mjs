import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {join} from 'node:path';
import {createHash} from 'node:crypto';
const [dir,preflight]=process.argv.slice(2),l=JSON.parse(readFileSync(new URL('../../docs/research-paper/panel-retention-results-v1.json',import.meta.url)));
const raw=readFileSync(join(dir,'report.json')),r=JSON.parse(raw),p=JSON.parse(readFileSync(preflight));
assert.equal(createHash('sha256').update(raw).digest('hex'),l.source.reportSha256);assert.equal(p.reportSha256,l.source.reportSha256);
for(const k of ['qualified','rejected'])assert.equal(p.counts[k],l.counts[k]);
assert.equal(p.selectedCounts.qualified,l.counts.selectedQualified);assert.equal(p.selectedCounts.missing,l.counts.selectedMissing);
for(const k of ['retainedReferences','uniqueGenomeFiles','uniqueQualifiedGenomes','uniqueSeedDevelopment','uniqueDevelopmentObservations','uniqueSeedAssessments','uniqueAssessmentObservations'])assert.equal(p[k],l.counts[k]);
assert.equal(r.runs.length,l.seeds);assert.deepEqual(r.config.arms,l.arms);
assert.deepEqual(r.runs.filter(x=>x.attempts.find(a=>a.arm==='retain-reference').index===-1).map(x=>x.seed),l.retainedSeeds);
const near=(a,b)=>assert.ok(Number.isFinite(a)&&Math.abs(a-b)<1e-12);
for(const [i,arm] of l.arms.entries())for(const [j,w] of l.widths.entries()){
 const x=r.byArm[arm].byWidth[w];near(x.distance,l.distance[i][j]);near(x.developmentSemanticDelta,l.development[i][j]);near(x.holdoutMinusDevelopment,l.qualityDelta[i][j][2]-l.development[i][j]);
 for(const [k,g] of l.goals.entries())near(x.qualityDelta[g],l.qualityDelta[i][j][k]);
}
for(const c of l.contrasts)for(const [j,w] of l.widths.entries()){
 const x=r.paired[c.comparison][w],d=x.distance,e=x.semanticEffect;near(d.mean,c.distance[j]);assert.equal(d.eligible,l.seeds);assert.equal(d.missing,0);
 assert.deepEqual([d.improved,d.unchanged,d.worsened],c.distanceDirections[j]);assert.deepEqual([e.improved,e.unchanged,e.worsened],c.semanticDirections[j]);
 for(const [k,g] of l.goals.entries())near(x.qualityDelta[g],c.qualityDelta[j][k]);
}
console.log('Verified panel retention publication ledger.');
