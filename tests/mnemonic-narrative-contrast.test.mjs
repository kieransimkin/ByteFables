import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {validateCorpus,evaluate} from '../experiments/mnemonic/narrative-contrast-benchmark.mjs';
const load=()=>JSON.parse(readFileSync(new URL('../experiments/mnemonic/narrative-contrast-corpus-v1.json',import.meta.url)));
test('balanced families, bag-matched pairs and 96 distinct stories',()=>{
 const c=validateCorpus(load());assert.equal(c.families,12);assert.equal(c.pairs,48);assert.equal(c.stories,96);
 assert.deepEqual(c.bySplit,{train:{families:6,pairs:24},development:{families:3,pairs:12},holdout:{families:3,pairs:12}});
});
test('reject lexical mismatch, order edits and family leakage',()=>{
 const c=load();c.families[0].pairs[0].negative=c.families[0].pairs[0].negative.replace('stones','rocks');assert.throws(()=>validateCorpus(c));
 const d=load();d.families[0].split='holdout';assert.throws(()=>validateCorpus(d));
 const e=load();e.families[1].pairs[0].positive=e.families[0].pairs[0].positive;assert.throws(()=>validateCorpus(e));
});
test('constant scorer ties, missingness explicit, only text passed',()=>{
 const r=evaluate(load(),{constant:(...args)=>{assert.equal(args.length,1);assert.equal(typeof args[0],'string');return 0;},missing:()=>null});
 assert.equal(r.rows.length,48);
 for(const split of ['train','development','holdout']){
  const a=r.summary[split].constant,b=r.summary[split].missing;
  assert.equal(a.overall.tie,a.overall.n);assert.equal(a.overall.strictAccuracy,0);assert.equal(a.overall.halfTieAccuracy,.5);assert.equal(a.strictFamilyWins,0);
  assert.equal(b.overall.missing,b.overall.n);assert.equal(b.overall.halfTieAccuracy,null);
 }
});
test('matched order perturbations, ties within tolerance and no nonfinite scores',()=>{
 const c=load(),positive=new Set(c.families.flatMap(f=>f.pairs.map(p=>p.positive)));
 const r=evaluate(c,{perfect:t=>Number(positive.has(t)),small:t=>positive.has(t)?1e-13:0});
 assert.equal(r.summary.holdout.perfect.strictFamilyWins,3);
 assert.equal(r.summary.holdout.perfect.overall.win,12);
 assert.equal(r.summary.holdout.small.overall.tie,12);
 assert.throws(()=>evaluate(c,{bad:()=>Infinity}));
});
