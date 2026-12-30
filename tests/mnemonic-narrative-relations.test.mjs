import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {relation as r,knowledge,extract,assess} from '../experiments/mnemonic/narrative-relations.mjs';
import {cases} from '../experiments/mnemonic/relational-contrast-cases.mjs';
const manifest=JSON.parse(readFileSync(new URL('../experiments/mnemonic/relational-scenarios-v1.json',import.meta.url)));
test('static assignment, unknown and explicit negation',()=>{
 const k=knowledge([r('assigned','carlos','key')]);
 assert.equal(k.classify(r('assigned','carlos','key')),'entailed');
 assert.equal(k.classify(r('assigned','snail','key')),'contradicted');
 assert.equal(k.classify(r('assigned','snail','key',false)),'entailed');
 assert.equal(k.classify(r('assigned','carlos','rope')),'unknown');
 assert.throws(()=>knowledge([r('assigned','carlos','key'),r('assigned','snail','key')]));
});
test('strict transitive precedence, reverse, cycles and negative closure',()=>{
 const facts=[r('before','a','b'),r('before','b','c')],k=knowledge(facts);
 assert.equal(k.classify(r('before','a','c')),'entailed');
 assert.equal(k.classify(r('before','c','a')),'contradicted');
 assert.equal(k.classify(r('before','a','a')),'contradicted');
 assert.equal(k.classify(r('before','a','d')),'unknown');
 assert.throws(()=>knowledge([...facts,r('before','c','a')]));
 assert.throws(()=>knowledge([...facts,r('before','a','c',false)]));
});
test('causal direction is not implicit negation or closure',()=>{
 const k=knowledge([r('causes','a','b'),r('causes','b','c')]);
 assert.equal(k.classify(r('causes','b','a')),'unknown');
 assert.equal(k.classify(r('causes','a','c')),'unknown');
 assert.equal(k.classify(r('causes','a','b',false)),'contradicted');
 assert.equal(knowledge([r('causes','a','b'),r('causes','b','a')]).classify(r('causes','b','a')),'entailed');
});
test('whole-sentence adapter, invalid context and unsupported input',()=>{
 assert.deepEqual(extract('Key was assigned to Carlos.'),r('assigned','carlos','key'));
 assert.deepEqual(extract('Rescue happened after survey.'),r('before','survey','rescue'));
 assert.deepEqual(extract('Glow was not caused by spark.'),r('causes','spark','glow',false));
 assert.equal(extract('Maybe glow was caused by spark.'),null);
 assert.equal(assess(['A happened before b.','B happened before a.'],'A happened before b.').status,'invalid-context');
 assert.equal(assess(['A caused b.','Perhaps c happened.'],'A caused b.').status,'unsupported');
});
test('all 864 cases, balanced classes, polarity, orientations, and exact extraction',()=>{
 const rows=cases(manifest);assert.equal(rows.length,864);
 for(const r of rows){
  assert.equal(knowledge(r.facts).classify(r.query),r.expected,r.id);
  const a=assess(r.context,r.claim);assert.equal(a.status,'evaluated',r.id);assert.equal(a.label,r.expected,r.id);
  assert.deepEqual(a.facts,r.facts);assert.deepEqual(a.query,r.query);
 }
 for(const split of ['train','development','holdout'])for(const kind of ['assigned','before','causes']){
  const rs=rows.filter(r=>r.split===split&&r.kind===kind),n=rs.length/3;
  for(const label of ['entailed','contradicted','unknown'])assert.equal(rs.filter(r=>r.expected===label).length,n);
 }
});
