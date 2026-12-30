import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {features,fit,score,MODES} from '../experiments/mnemonic/narrative-context-ranker.mjs';
import {evaluate} from '../experiments/mnemonic/narrative-contrast-benchmark.mjs';
const load=()=>JSON.parse(readFileSync(new URL('../experiments/mnemonic/narrative-contrast-corpus-v1.json',import.meta.url)));
test('deterministic fit, training-only IDs and finite scoring',()=>{
 const c=load();
 for(const m of MODES){
  const a=fit(c,m);assert.deepEqual(a,fit(c,m));assert.equal(a.trainingPairIds.length,24);
  assert.deepEqual(a.trainingPairIds,c.families.filter(f=>f.split==='train').flatMap(f=>f.pairs.map(p=>p.id)));
  assert.ok(a.finalLoss<=a.initialLoss+1e-12);assert.ok(Number.isFinite(score(a,'The fox ran.')));
 }
});
test('reversing development and holdout labels cannot change fit',()=>{
 const c=load(),d=structuredClone(c);
 for(const f of d.families.filter(f=>f.split!=='train'))for(const p of f.pairs)[p.positive,p.negative]=[p.negative,p.positive];
 for(const m of MODES)assert.deepEqual(fit(c,m),fit(d,m));
});
test('surface control ties all matched pairs; context features distinguish ordered role alignment',()=>{
 const c=load(),m=fit(c,'surface'),r=evaluate(c,{surface:t=>score(m,t)});
 for(const s of ['train','development','holdout'])assert.equal(r.summary[s].surface.overall.tie,r.summary[s].surface.overall.n);
 const a=features('Alice carried apples. Bob carried pears. Alice carried apples.'),b=features('Alice carried apples. Bob carried pears. Alice carried pears.');
 assert.ok(a.finalOrderReuse>b.finalOrderReuse);
});
test('ablation dimensions and malformed model rejection',()=>{
 const c=load(),a=fit(c,'surface'),b=fit(c,'transition'),d=fit(c,'context');
 assert.ok(a.keys.length<b.keys.length&&b.keys.length<d.keys.length);
 assert.throws(()=>score({...d,scales:d.scales.map(()=>0)},'Fox ran.'));
 assert.throws(()=>features(''));assert.throws(()=>fit(c,'invalid'));
});
