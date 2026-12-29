import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {join} from 'node:path';
import {createHash} from 'node:crypto';
import {mutationLineage} from './mutation-lineage.mjs';
import {pairedEffects} from './descendant-replication-effects.mjs';
const [initial,replication]=process.argv.slice(2);
const ledger=JSON.parse(readFileSync(new URL('../../docs/research-paper/descendant-replication-results-v1.json',import.meta.url)));
const prior=JSON.parse(readFileSync(new URL('../../docs/research-paper/descendant-front-results-v1.json',import.meta.url)));
const hash=x=>createHash('sha256').update(x).digest('hex'),checked=(p,h)=>{const raw=readFileSync(p);assert.equal(hash(raw),h);return JSON.parse(raw);};
const a=checked(join(initial,'report.json'),prior.source.reportSha256),b=checked(join(replication,'report.json'),ledger.source.reportSha256),s=checked(join(replication,'replication-summary.json'),ledger.source.summarySha256);
const close=(x,y)=>{if(x===null||y===null)assert.equal(x,y);else assert.ok(Math.abs(x-y)<1e-12);};
assert.equal(s.reportSha256,ledger.source.reportSha256);
for(const [i,seed] of b.config.seeds.entries()){const raw=readFileSync(join(replication,'selection-'+seed+'.json'));assert.equal(hash(raw),ledger.locks[i]);assert.equal(s.lockSha256[seed],ledger.locks[i]);assert.deepEqual(JSON.parse(raw),b.runs[i].locked);}
for(const [label,report] of [['initial',a],['replication',b]]){
 const d=mutationLineage(report),l=ledger.lineage[label];
 for(const phase of ['selection','holdout'])for(const [i,k] of ledger.lineage.categories.entries()){
  const x=d[phase].byCategory[k],row=l[phase][i];assert.equal(x.count,row[0]);for(const [j,w] of [32,33].entries())close(x.meanDistanceByWidth[w],row[j+1]);
 }
 for(const [arm,counts] of Object.entries(l.arms))assert.deepEqual(ledger.lineage.categories.map(k=>d.byArm[arm].counts[k]),counts);
}
for(const p of ledger.policies)for(const row of p.widths){
 const x=s.byPolicy[p.id][row.bits/8];
 assert.equal(x.replication.eligible,8);assert.equal(x.replication.improved,p.improved);assert.equal(x.replication.unchanged,p.unchanged);assert.equal(x.replication.worsened,p.worsened);
 assert.deepEqual([x.control.slots,x.treatment.slots],p.slots);
 for(const [i,k] of ['control','treatment'].entries())close(x[k].distance,row.distance[i]);
 for(const [i,v] of x.replicationSeedEffects.entries())close(v.distanceDelta,row.paired[i]);
 close(x.replication.mean,pairedEffects(row.paired).mean);
 for(const [i,k] of ledger.columns.entries())close(x.qualityDelta[k],row.qualityDelta[i]);
}
console.log('Verified both ancestry cohorts and replication effects against pinned reports.');
