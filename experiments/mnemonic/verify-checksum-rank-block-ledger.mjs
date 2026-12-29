import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
const raw=readFileSync(process.argv[2]),d=JSON.parse(raw),l=JSON.parse(readFileSync(new URL('../../docs/research-paper/checksum-rank-block-results-v1.json',import.meta.url)));
assert.equal(createHash('sha256').update(raw).digest('hex'),l.source.diagnosticSha256);
assert.equal(d.reportSha256,l.source.sparseReportSha256);assert.deepEqual(d.allocations,l.modes);
assert.deepEqual({...d.counts,uniqueSeedGenomes:d.uniqueSeedGenomes,uniqueObservations:d.uniqueObservations},l.counts);
for(const op of l.operators)for(const row of op.widths){
 const w=row.bits/8,x=d.byOperator[op.id][w];
 assert.equal(x.eligibleSeeds,16);assert.equal(x.missingSeeds,0);
 for(const [j,mode] of l.modes.entries()){
  for(const [key,factor] of [['combined','both'],['checksumOnly','checksumOnly'],['grammarOnly','grammarOnly']])assert.ok(Math.abs(x.allocations[mode][factor].meanNormalizedDistance-row[key][j])<1e-12);
  assert.equal(x.allocations[mode].both.changedFraction,1);
  if(j){const p=d.paired[op.id][w][mode].both;assert.deepEqual([p.improved,p.unchanged,p.worsened],row.directions[j-1]);}
 }
}
console.log('Verified rank-block diagnostic publication ledger.');
