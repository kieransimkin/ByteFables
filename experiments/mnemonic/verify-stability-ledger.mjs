// Recompute ledger values from the immutable original stability audit.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {summarizeMapping,decomposeMapping,aggregateMapping} from './encoding-stability.mjs';
const [ledgerFile,auditFile]=process.argv.slice(2);assert.ok(ledgerFile&&auditFile);
const d=JSON.parse(readFileSync(ledgerFile)),raw=readFileSync(auditFile);
assert.equal(createHash('sha256').update(raw).digest('hex'),d.source.auditSha256);
const a=JSON.parse(raw);assert.equal(a.reportSha256,d.source.reportSha256);assert.equal(a.fixturesPerWidth,d.fixturesPerWidth);
let total=0,novel=0,changed=0;
for(const r of a.runs){
 assert.equal(new Set(r.genomes.map(g=>g.id)).size,r.genomes.length);
 for(const g of r.genomes){
  for(const w of [32,33]){
   const observations=g.observations.filter(o=>o.bytes===w);
   assert.deepEqual(observations.map(o=>o.index),Array.from({length:d.fixturesPerWidth},(_,i)=>i));
   for(const o of observations){
    assert.equal(o.normalizedDistance,o.tokenDistance/Math.max(o.referenceTokens,o.candidateTokens));
    if(o.exact)assert.equal(o.tokenDistance,0);
   }
   assert.deepEqual(summarizeMapping(observations),g.byWidth[w]);
   total+=observations.length;if(g.id!==d.incumbent){novel+=observations.length;changed+=observations.filter(o=>!o.exact).length;}
  }
 }
}
assert.equal(total,d.uniqueSeedGenomeObservations);assert.equal(novel,d.nonIncumbentObservations);assert.equal(changed,d.nonIncumbentChanged);
for(const p of d.policies)for(const w of p.widths){
 const width=w.bits/8,parts=a.runs.map(r=>{
  const arm=r.arms.find(x=>x.policy===p.id);
  return decomposeMapping(arm.finalists.map(id=>r.genomes.find(g=>g.id===id)),d.incumbent,width);
 });
 const x=aggregateMapping(parts);
 for(const k of ['selectedSlots','incumbentSlots','nonIncumbentSlots','seedsWithNonIncumbents'])assert.equal(x[k],p[k]);
 for(const [actual,expected] of [[x.all.changedFraction,w.allChanged],[x.all.meanNormalizedDistance,w.allDistance],[x.nonIncumbent.changedFraction,w.novelChanged],[x.nonIncumbent.meanNormalizedDistance,w.novelDistance]])assert.ok(Math.abs(actual-expected)<1e-12);
}
console.log('Verified mapping ledger:',d.schema,total,'observations');
