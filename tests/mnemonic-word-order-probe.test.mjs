import assert from 'node:assert/strict';
import test from 'node:test';
import {readFileSync} from 'node:fs';
import {qualityFeatures,CRITERIA} from '../experiments/mnemonic/quality-model.mjs';
import {perturb,wordClass,trainDirection,directionScore,evaluate} from '../experiments/mnemonic/glimmerfable-word-order-probe.mjs';
const dataset=JSON.parse(readFileSync(new URL('../experiments/mnemonic/quality-labels-v0.json',import.meta.url)));
test('exact reverse preserves tokens and detects unchanged controls',()=>{
 const p=perturb('Jealous kettles interrogated bewildered penguins.');
 assert.equal(p.reverse,'penguins bewildered interrogated kettles jealous');
 assert.equal(p.changed,true);assert.equal(p.wordCount,5);
 assert.equal(perturb('Socks socks socks socks.').changed,false);
 assert.deepEqual(qualityFeatures(p.forward),qualityFeatures(p.reverse));
});
test('directional comparator uses high-coherence training originals only',()=>{
 const rows=[{text:'Penguins applauded carefully.',ratings:{coherent:4}},
 {text:'Carefully applauded penguins.',ratings:{coherent:0}}];
 const model=trainDirection(rows);
 assert.equal(model.examples,1);
 assert.equal(wordClass('applauded'),'past-suffix');
 assert.equal(wordClass('carefully'),'adverb-suffix');
 assert.ok(directionScore(model,rows[0].text)>directionScore(model,rows[1].text));
 for(const a of ['^',...model.vocabulary]){
  const total=model.vocabulary.reduce((s,b)=>s+(1+(model.counts.get(a+' '+b)??0))/(model.vocabulary.length+(model.contexts.get(a)??0)),0);
  assert.ok(Math.abs(total-1)<1e-12);
 }
});
test('entire fixed label set has exact reversal feature collisions',()=>{
 for(const r of dataset.rows){
  const p=perturb(r.text);
  assert.deepEqual(qualityFeatures(p.forward),qualityFeatures(p.reverse));
 }
});
test('complete grouped probe keeps all heads and denominators',()=>{
 const d=evaluate(dataset);
 assert.equal(d.original.rows.length,20);assert.equal(d.cyclic.length,13);
 assert.equal(d.selectedModel,null);assert.equal(d.humanQualityMeasured,false);
 for(const f of [d.original,...d.cyclic]){
  const s=f.summary;
  assert.equal(s.changed+s.unchanged,s.rows);
  assert.equal(s.changed,s.exactFeatureCollisions);
  for(const k of CRITERIA)assert.equal(s.frozenHeadTies[k],s.changed);
  assert.equal(s.directionPrefersOriginal+s.directionPrefersReverse+s.directionTies,s.highCoherenceChanged);
  assert.ok(f.rows.every(r=>f.heldGroups.includes(r.group)));
 }
});
