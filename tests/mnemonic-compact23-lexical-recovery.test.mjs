import test from 'node:test';
import assert from 'node:assert/strict';
import {normalizeLexicalText,createLexicalRecovery} from '../experiments/mnemonic/compact23-lexical-recovery.mjs';
const vocabulary=['cat','bat','rat','dog','red','blue','bird','catdog','do','g'];
const mock=(map,options={})=>createLexicalRecovery({vocabulary,wordCount:2,payloadBytes:1,
 inspect:(s,{maxParses})=>map[s]??{status:'no-valid-payload',parseCount:1},...options});
const ok=payload=>({status:'unique-payload',parseCount:1,payload});
test('format normalization is explicit and non-lossy for tokens',()=>{
 assert.equal(normalizeLexicalText('  CAT.\nDOG\u00a0 '),'cat dog');
 assert.equal(normalizeLexicalText('Cat.Dog.'),'cat dog');
 for(const s of ['cat 2 dog','cát dog','сat dog','cat-dog','cat/dog','...','cat\u200bdog'])assert.equal(normalizeLexicalText(s),null);
 const r=mock({'cat dog':ok('aa'),'bat dog':ok('bb')});
 assert.deepEqual(r.recover('CAT. DOG.'),{status:'normalized-payload',examinedCandidates:1,examinedParses:1,payload:'aa'});
 assert.equal(r.recover('cat dog',{allowRepair:true}).payload,'aa');
});
test('letter edits and boundary repair run automatically and can be explicitly disabled',()=>{
 const r=mock({'cat dog':ok('aa')});
 for(const typo of ['ct dog','caat dog','cot dog','cta dog','bat dog','catdog','ca t dog','cat do g']){
  assert.equal(r.recover(typo,{allowRepair:false}).status,'no-valid-payload');
  const x=r.recover(typo);
  assert.equal(x.status,'repaired-payload',typo);
  assert.equal(x.payload,'aa');assert.equal(x.correctedText,'cat dog');
 }
 assert.equal(r.recover('cot dug',{allowRepair:true}).status,'no-valid-payload');
 assert.equal(r.recover('dog cat',{allowRepair:true}).status,'no-valid-payload');
});
test('all alternative candidates are examined and collisions are rejected',()=>{
 const r=mock({'cat dog':ok('aa'),'bat dog':ok('bb')});
 const x=r.recover('hat dog',{allowRepair:true});
 assert.equal(x.status,'payload-ambiguous');assert.ok(!('payload' in x));
 const same=mock({'cat dog':ok('aa'),'bat dog':ok('aa')}).recover('hat dog',{allowRepair:true});
 assert.equal(same.status,'repaired-payload');assert.equal(same.validCandidates,2);
 assert.ok(!('correctedText' in same));
 const direct=mock({'cat dog':{status:'payload-ambiguous',parseCount:2},'bat dog':ok('aa')});
 assert.equal(direct.recover('cat dog',{allowRepair:true}).status,'payload-ambiguous');
});
test('candidate or aggregate parse budget exhaustion never returns a partial success',()=>{
 const x=mock({'cat dog':ok('aa')},{maxCandidates:1}).recover('hat dog',{allowRepair:true});
 assert.equal(x.status,'budget');assert.ok(!('payload' in x));
 const y=mock({'cat dog':ok('aa')},{maxTotalParses:2}).recover('hat dog',{allowRepair:true});
 assert.equal(y.status,'budget');assert.ok(!('payload' in y));
 const z=mock({}, {inspect:()=>({status:'budget'})}).recover('cat dog',{allowRepair:true});
 assert.equal(z.status,'budget');assert.ok(!('payload' in z));
});

test('default fallback never searches after valid, ambiguous, budget-exhausted or malformed direct input',()=>{
 for(const direct of [ok('aa'),{status:'payload-ambiguous',parseCount:2},{status:'budget'}]){
  const calls=[];
  const r=mock({}, {inspect(s){calls.push(s);return direct;}});
  const got=r.recover('cat dog');
  assert.deepEqual(calls,['cat dog']);
  assert.equal(got.status,direct.status==='unique-payload'?'normalized-payload':direct.status);
 }
 const calls=[];
 const r=mock({}, {inspect(s){calls.push(s);return {status:'no-valid-payload',parseCount:1};}});
 assert.equal(r.recover('cat 2 dog').status,'invalid');
 assert.deepEqual(calls,[]);
 assert.equal(r.recover('cot dog',{allowRepair:false}).status,'no-valid-payload');
 assert.deepEqual(calls,['cot dog']);
 r.recover('cot dog');
 assert.ok(calls.includes('cat dog'));
});
