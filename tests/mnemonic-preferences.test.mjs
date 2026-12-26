import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { trainQuality,predictQuality } from '../experiments/mnemonic/quality-model.mjs';
import { preferencePairsFromRatings,validatePreferences,trainPreferences } from '../experiments/mnemonic/quality-preferences.mjs';
import { createPreferenceTasks } from '../experiments/mnemonic/preference-tasks.mjs';
const labels=JSON.parse(readFileSync(new URL('../experiments/mnemonic/quality-labels-v0.json',import.meta.url),'utf8'));
test('derived preferences are reproducible with no cross-split text leakage',()=>{
 const prefs=preferencePairsFromRatings(labels),info=validatePreferences(prefs,labels);
 assert.equal(info.counts.train,468);assert.equal(info.counts.holdout,180);
 const a=trainPreferences(labels,prefs),b=trainPreferences(labels,prefs);
 assert.deepEqual(a,b);
 for(const k of labels.criteria){
  assert.equal(a.evaluation.pairwise[k].before.n,30);assert.equal(a.evaluation.pairwise[k].after.n,30);
  assert.ok(Number.isFinite(a.evaluation.pairwise[k].after.logLoss));
 }
});
test('no preference text or group may leak into heldout, reversed duplicate rejected',()=>{
 const prefs=preferencePairsFromRatings(labels);
 const bad=JSON.parse(JSON.stringify(prefs));bad.rows[0].split='holdout';
 assert.throws(()=>validatePreferences(bad,labels),/leakage/);
 const row=prefs.rows[0];prefs.rows.push({...row,left:row.right,right:row.left});
 assert.throws(()=>validatePreferences(prefs,labels),/Duplicate/);
});
test('independent user preferences can change the learned ranking',()=>{
 const prefs={schema:'BFL-preferences/0',rows:[{group:'new-a',split:'train',criterion:'cool',left:'Clerks carefully sorted receipts.',right:'Purple meteors shattered ancient towers.',choice:'left',source:'fixture-rater'}]};
 const before=trainQuality(labels).model,after=trainPreferences(labels,prefs,{epochs:800,anchor:0.001}).model;
 const margin=m=>predictQuality(m,prefs.rows[0].left).cool-predictQuality(m,prefs.rows[0].right).cool;
 assert.ok(margin(after)>margin(before));
});
test('comparison task export is blinded, disjoint and uses only public synthetic text',()=>{
 const {model}=trainQuality(labels),opts={criterion:'cool',count:8,seed:5,labels};
 const tasks=createPreferenceTasks(model,opts);
 assert.deepEqual(tasks,createPreferenceTasks(model,opts));
 assert.equal(tasks.tasks.length,8);
 const words=tasks.tasks.flatMap(t=>[t.left,t.right]).map(s=>s.toLowerCase());
 assert.equal(new Set(words).size,words.length);
 assert.ok(tasks.tasks.some(t=>t.split==='holdout'));
 assert.ok(tasks.tasks.every(t=>!Object.hasOwn(t,'score')&&!Object.hasOwn(t,'family')&&!Object.hasOwn(t,'entropy')));
});
