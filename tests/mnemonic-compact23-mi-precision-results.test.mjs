import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const r=JSON.parse(readFileSync(new URL('../docs/research-paper/compact23-mi-precision-results-v1.json',import.meta.url)));
test('precision ledger records six completed matrix cells and valid event counts',()=>{
 assert.equal(r.source.runId,52189346555);
 assert.equal(r.source.collectorRunId,52190103886);
 assert.equal(r.cells.length,6);
 assert.equal(new Set(r.cells.map(c=>c.artifactId)).size,6);
 assert.equal(r.settings.replicationsPerTruthCondition,1000);
 for(const c of r.cells){
  assert.equal(c.participants,c.cohorts*8);
  assert.match(c.artifactDigest,/^sha256:[0-9a-f]{64}$/);
  assert.equal(Object.keys(c.scenarios).length,5);
  for(const [name,s] of Object.entries(c.scenarios)){
   for(const [key,v] of Object.entries(s)){
    if(key.includes('Oracle')&&(name==='mcar'||name==='codec-dependent-mar'))assert.equal(v,null);
    else assert.ok(Number.isInteger(v)&&v>=0&&v<=1000);
   }
  }
 }
 for(const margin of [.05,.1,.15]){
  const [a,b]=r.cells.filter(c=>c.margin===margin);
  assert.ok(b.scenarios['differential-outcome-mnar'].boundaryZeroShiftDeclarations>a.scenarios['differential-outcome-mnar'].boundaryZeroShiftDeclarations);
 }
});
