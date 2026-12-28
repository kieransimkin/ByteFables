import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const catalogue=JSON.parse(readFileSync(new URL('../docs/research-paper/model-catalogue-v1.json',import.meta.url),'utf8'));
const evidence=JSON.parse(readFileSync(new URL('../docs/research-paper/matched-fitness-smoke-results-v1.json',import.meta.url),'utf8'));
test('named families are purpose-led and versions retain immutable identities',()=>{
 assert.equal(catalogue.schema,'BFL-research-model-catalogue/1');
 const families=new Set(),ids=new Set();
 for(const f of catalogue.families){
  assert.match(f.name,/^[A-Z][A-Za-z]+Fable$/);
  assert.ok(f.purpose&&f.rationale&&!families.has(f.name));families.add(f.name);
  for(const v of f.versions){assert.match(v.genomeId,/^[a-f0-9]{64}$/);assert.ok(!ids.has(v.genomeId));ids.add(v.genomeId);}
 }
 const dense=catalogue.families.find(f=>f.name==='DenseFable');
 assert.deepEqual(dense.versions.map(v=>v.genomeId),[evidence.compactId,evidence.controlId]);
 const recall=catalogue.families.find(f=>f.name==='RecallFable');
 assert.equal(recall.parentFamily,dense.name);
 assert.equal(recall.versions[0].genomeId,evidence.candidate.id);
 assert.equal(recall.versions[0].parentGenomeId,evidence.compactId);
 assert.equal(recall.versions[0].status,'experimental-candidate');
});
test('smoke ledger reports same candidate across arms without multiplying evidence',()=>{
 assert.equal(evidence.config.distinctNonIncumbentProposals,2);
 assert.equal(evidence.config.holdoutStories,8);
 for(const ids of Object.values(evidence.locked))assert.ok(ids.includes(evidence.candidate.id));
 assert.equal(evidence.candidate.checksumBits,32);
 assert.equal(evidence.candidate.bounds[0].maxWords,23);
 assert.ok(evidence.holdout[evidence.candidate.id][2]<evidence.holdout[evidence.compactId][2]);
});
