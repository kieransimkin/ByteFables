import test from 'node:test';
import assert from 'node:assert/strict';
import {widthSelection,widthDeltas,semanticFloor} from '../experiments/mnemonic/width-balanced-fitness.mjs';
import {ALL_GOALS,selectFront} from '../experiments/mnemonic/matched-fitness-search.mjs';
const row=(a,b)=>({bySize:{32:Object.fromEntries(ALL_GOALS.map(k=>[k,a])),33:Object.fromEntries(ALL_GOALS.map(k=>[k,b]))}});
test('pooled improvement can conceal a regression; worst-width compares matched differences',()=>{
 const baseline=row(.5,.8),skew=row(.8,.7),balanced=row(.55,.85);
 assert.ok(widthSelection(skew,baseline,'pooled').coherent>widthSelection(balanced,baseline,'pooled').coherent);
 assert.ok(widthSelection(skew,baseline,'worst-width').coherent<.5);
 assert.ok(widthSelection(balanced,baseline,'worst-width').coherent>.5);
 assert.ok(Math.abs(widthDeltas(skew,baseline)[33].coherent+.1)<1e-12);
 assert.deepEqual(widthSelection(baseline,baseline,'worst-width'),Object.fromEntries(ALL_GOALS.map(k=>[k,.5])));
 for(const policy of ['pooled','worst-width']){
  const rows=[['skew',skew],['balanced',balanced],['base',baseline]].map(([id,x])=>({id,selection:widthSelection(x,baseline,policy)}));
  assert.deepEqual(selectFront(rows,ALL_GOALS).map(x=>x.id),[policy==='pooled'?'skew':'balanced']);
 }
});
test('missing stratum and out-of-range evidence fail closed',()=>{
 assert.throws(()=>widthSelection({bySize:{32:{}}},row(.5,.5),'pooled'));
 assert.throws(()=>widthSelection(row(1.1,.5),row(.5,.5),'worst-width'));
 assert.throws(()=>widthSelection(row(.5,.5),row(.5,.5),'unknown'));
});

test('semantic floor excludes a regression at either width, including a pooled improvement',()=>{
 const baseline=row(.5,.8);
 assert.equal(semanticFloor(row(.8,.7),baseline),false);
 assert.equal(semanticFloor(row(.49,.9),baseline),false);
 assert.equal(semanticFloor(row(.5,.8),baseline),true);
 assert.equal(semanticFloor(row(.51,.81),baseline),true);
 assert.throws(()=>semanticFloor({bySize:{32:{}}},baseline));
});
