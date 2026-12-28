import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {summarizeMapping} from './encoding-stability.mjs';
const [ledger,audit]=process.argv.slice(2),d=JSON.parse(readFileSync(ledger)),raw=readFileSync(audit),a=JSON.parse(raw);
assert.equal(createHash('sha256').update(raw).digest('hex'),d.source.auditSha256);assert.equal(a.reportSha256,d.source.reportSha256);
const counts={total:0,nonIncumbent:0,checksumChanged:0,changed:Object.fromEntries(d.factors.map(f=>[f,0]))};
for(const r of a.runs)for(const g of r.genomes)for(const w of [32,33]){
 const obs=g.observations.filter(o=>o.bytes===w);assert.deepEqual(obs.map(o=>o.index),Array.from({length:64},(_,i)=>i));
 for(const f of d.factors){for(const o of obs)assert.equal(o[f].normalizedDistance,o[f].tokenDistance/Math.max(o[f].referenceTokens,o[f].candidateTokens));assert.deepEqual(summarizeMapping(obs.map(o=>o[f])),g.byWidth[w][f]);}
 counts.total+=obs.length;if(g.id!==d.incumbent){counts.nonIncumbent+=obs.length;counts.checksumChanged+=obs.filter(o=>o.checksumChanged).length;for(const f of d.factors)counts.changed[f]+=obs.filter(o=>!o[f].exact).length;}
}
assert.deepEqual(counts,d.counts);const mean=x=>x.reduce((a,b)=>a+b,0)/x.length;
for(const row of d.rows){const x=a.byPolicy[row.policy][row.width].nonIncumbent,groups=a.runs.map(r=>r.arms.find(b=>b.policy===row.policy).ids.filter(id=>id!==d.incumbent).map(id=>r.genomes.find(g=>g.id===id).byWidth[row.width])).filter(g=>g.length);assert.equal(groups.length,row.seeds);assert.equal(groups.reduce((n,g)=>n+g.length,0),row.slots);assert.equal(x.seeds,row.seeds);assert.equal(x.slots,row.slots);for(const f of d.factors)for(const k of ['changedFraction','meanNormalizedDistance']){assert.ok(Math.abs(mean(groups.map(g=>mean(g.map(y=>y[f][k]))))-row.metrics[f][k])<1e-12);assert.ok(Math.abs(x.metrics[f][k]-row.metrics[f][k])<1e-12);}}
console.log('Verified attribution ledger',counts);
