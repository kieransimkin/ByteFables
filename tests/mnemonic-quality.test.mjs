import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { trainQuality, predictQuality, scoreStory, validateLabels, objectiveValue, CRITERIA } from '../experiments/mnemonic/quality-model.mjs';
const dataset=JSON.parse(readFileSync(new URL('../experiments/mnemonic/quality-labels-v0.json',import.meta.url),'utf8'));
test('labelled quality model is reproducible and held-out groups remain separate',()=>{
 const a=trainQuality(dataset),b=trainQuality(dataset);
 assert.deepEqual(a,b);
 assert.equal(a.model.training.counts.train,52);assert.equal(a.model.training.counts.holdout,20);
 assert.equal(Object.keys(a.evaluation).length,CRITERIA.length);
 for(const k of CRITERIA){
  assert.equal(a.evaluation[k].n,20);
  assert.ok(a.evaluation[k].mae>=0&&a.evaluation[k].mae<=1);
  assert.ok(a.evaluation[k].accuracy>=0&&a.evaluation[k].accuracy<=1);
 }
 const bad=JSON.parse(JSON.stringify(dataset));bad.rows[0].split='holdout';
 assert.throws(()=>validateLabels(bad),/Group leakage/);
});
test('quality prediction measures separate criteria and is bounded',()=>{
 const {model}=trainQuality(dataset);
 const a=predictQuality(model,'Jealous kettles interrogated bewildered penguins.');
 const d=predictQuality(model,'Careful auditors verified signed ledgers before filing invoices.');
 assert.ok(a.absurd>d.absurd);assert.ok(d.diligent>a.diligent);
 const story=scoreStory(model,'Jealous kettles interrogated bewildered penguins. Careful auditors verified signed ledgers before filing invoices.');
 assert.equal(story.sentences,2);
 for(const k of CRITERIA)assert.ok(story[k]>=0&&story[k]<=1);
 assert.equal(objectiveValue(story,'compact'),0);assert.equal(objectiveValue(story,'cool'),story.cool);
});
