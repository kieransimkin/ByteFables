import test from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {decompose,difference,featureGroup,tokenLocality,fixtures,PANELS,COMPONENTS,summarize} from '../experiments/mnemonic/coherence-feature-decomposition.mjs';
import {scoreStory} from '../experiments/mnemonic/quality-model.mjs';
const model={schema:'BFL-quality-model/0',keys:['bias','length','unique','known','action','alliteration','word:fox'],weights:Object.fromEntries(['cool','absurd','diligent','vivid','coherent','rhythm'].map(k=>[k,[.3,.8,.2,-.3,.4,.1,.5]]))};
const close=(a,b)=>assert.ok(Math.abs(a-b)<1e-12);
test('exact score accounting for ordinary, repeated and fragment stories',()=>{
 for(const t of ['The fox jumped. A raven called.','The fox jumped. The fox jumped. Fox.','Fox.','The fox jumped. The fox ran.']){
  const d=decompose(model,t);assert.equal(d.coherent,scoreStory(model,t).coherent);
  close(d.base+Object.values(d.contributions).reduce((s,x)=>s+x,0),d.coherent);
 }
 const d=difference(decompose(model,'The fox jumped. Fox.'),decompose(model,'The fox jumped. A raven called.'));
 close(Object.values(d.components).reduce((s,x)=>s+x,0),d.coherenceDelta);
});
test('bias-only and cancelling logits, unknown features fail closed',()=>{
 const m={...model,keys:['bias'],weights:Object.fromEntries(Object.keys(model.weights).map(k=>[k,[.3]]))};
 const d=decompose(m,'Fox jumped.');assert.ok(Object.values(d.contributions).every(v=>v===0));
 const cancel={...m,keys:['bias','unique','noAction'],weights:Object.fromEntries(Object.keys(m.weights).map(k=>[k,[0,1,-1]]))};
 close(decompose(cancel,'Fox.').raw,.5);
 assert.throws(()=>featureGroup('unknown'));assert.equal(featureGroup('word:fox'),'words');
});
test('locality distinguishes selected order permutations, null below three clauses',()=>{
 assert.equal(tokenLocality('Fox jumped. Raven called.'),null);
 assert.ok(tokenLocality('Fox jumped. Fox ran. Raven called. Raven flew.')>tokenLocality('Fox jumped. Raven called. Fox ran. Raven flew.'));
});
test('fixtures and empty summary',()=>{
 const h=x=>createHash('sha256').update(x).digest('hex'),xs=PANELS.flatMap(p=>fixtures(p,h));assert.equal(xs.length,256);assert.equal(new Set(xs).size,256);
 assert.equal(summarize([])[32].coherenceDelta.fresh.withinSeed,null);assert.equal(COMPONENTS.length,8);
});
