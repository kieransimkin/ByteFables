import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {validateCorpus,evaluate} from '../experiments/mnemonic/relational-paraphrase-benchmark.mjs';
const load=()=>JSON.parse(readFileSync(new URL('../experiments/mnemonic/relational-paraphrase-corpus-v1.json',import.meta.url)));
test('balanced families and explicit typed labels',()=>{
 const c=load(),r=evaluate(c);
 assert.deepEqual(r.counts,{families:12,cases:36,bySplit:{train:18,development:9,holdout:9}});
 assert.equal(r.summary.all.overall.structuredCorrect,36);
 assert.equal(r.summary.all.overall.canonical.correct,36);
});
test('all four conditions retain denominators and separate unsupported from unknown',()=>{
 const r=evaluate(load());
 for(const s of Object.values(r.summary))for(const v of [s.overall,...Object.values(s.byKind)])for(const k of ['canonical','contextOnly','queryOnly','authored']){
  const q=v[k];assert.equal(q.n,v.n);
  assert.equal(Object.values(q.confusion).flatMap(x=>Object.values(x)).reduce((a,b)=>a+b,0),q.n);
  assert.equal(q.accuracy,q.evaluated?q.correct/q.evaluated:null);
 }
});
test('corpus rejects duplicate identities, wrong split balance and malformed typed relations',()=>{
 const a=load();a.families[1].id=a.families[0].id;assert.throws(()=>validateCorpus(a));
 const b=load();b.families[0].split='holdout';assert.throws(()=>validateCorpus(b));
 const c=load();c.families[0].facts[0].positive='true';assert.throws(()=>validateCorpus(c));
});
test('canonical controls isolate extraction from inference without requiring authored failure',()=>{
 const r=evaluate(load());
 for(const x of r.rows){assert.equal(x.canonical.status,'evaluated');assert.equal(x.canonical.label,x.oracle);}
});
