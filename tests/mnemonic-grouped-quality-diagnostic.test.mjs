import assert from 'node:assert/strict';
import test from 'node:test';
import {readFileSync} from 'node:fs';
import {foldPlan,pairs,median,metrics,evaluate} from '../experiments/mnemonic/glimmerfable-grouped-quality-diagnostic.mjs';
import {CRITERIA} from '../experiments/mnemonic/quality-model.mjs';
const dataset=JSON.parse(readFileSync(new URL('../experiments/mnemonic/quality-labels-v0.json',import.meta.url)));
test('cyclic groups remain separated and original holdout is never used for resampling',()=>{
 const [original,...folds]=foldPlan(dataset);
 assert.equal(original.train.length,52);assert.equal(original.holdout.length,20);
 assert.equal(folds.length,13);
 const counts=new Map();
 for(const f of folds){
  assert.equal(f.train.length,44);assert.equal(f.holdout.length,8);
  assert.ok([...f.train,...f.holdout].every(r=>r.split==='train'));
  assert.ok(f.train.every(r=>!f.held.includes(r.group)));
  for(const g of f.held)counts.set(g,(counts.get(g)??0)+1);
 }
 assert.equal(counts.size,13);assert.ok([...counts.values()].every(x=>x===2));
});
test('median and pair-order accounting include prediction ties and exclude label ties',()=>{
 assert.equal(median([4,1,3,2]),2.5);
 assert.deepEqual(pairs([0,1,2],[0,0,2]),{comparable:3,concordant:2,discordant:0,tied:1,labelTies:0,accuracy:2.5/3});
 assert.equal(pairs([1,1],[0,1]).accuracy,null);
 assert.equal(pairs([1,0],[0,1]).accuracy,0);
});
test('error metrics retain strong median baseline and bias direction',()=>{
 const row=(a,p)=>({actual:Object.fromEntries(CRITERIA.map(k=>[k,a])),
 predicted:Object.fromEntries(CRITERIA.map(k=>[k,p])),
 meanBaseline:Object.fromEntries(CRITERIA.map(k=>[k,.5])),
 medianBaseline:Object.fromEntries(CRITERIA.map(k=>[k,0]))});
 const s=metrics([row(0,.25),row(0,.25),row(1,.75)]).absurd;
 assert.equal(s.mae,.25);assert.equal(s.medianMae,1/3);
 assert.ok(Math.abs(s.signedBias-1/12)<1e-12);
 assert.equal(s.pairOrder.accuracy,1);
});
test('complete diagnostic preserves historical split and all six heads',()=>{
 const d=evaluate(dataset);
 assert.equal(d.original.groups,5);assert.equal(d.cyclic.groups,13);assert.equal(d.folds.length,14);
 assert.equal(d.selectedModel,null);assert.equal(d.humanQualityMeasured,false);
 for(const summary of [d.original,d.cyclic])for(const k of CRITERIA){
  assert.ok(Number.isFinite(summary.byHead[k].macroMae));
  assert.ok(summary.byHead[k].groupsWithComparablePairs<=summary.groups);
 }
});
