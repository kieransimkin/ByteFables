import test from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {createGrammarRepairIndex} from '../experiments/mnemonic/compact23-lexical-grammar.mjs';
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

test('order profile enumerates adjacent words and all two/three-word clause splits without punctuation',()=>{
 const opts={repairProfile:'lexical-order-v2'};
 const r=mock({'cat dog':ok('aa')});
 assert.equal(r.recover('dog cat').status,'no-valid-payload');
 assert.equal(r.recover('dog cat',opts).payload,'aa');
 assert.deepEqual(r.recover('dog cat',opts).repairKinds,['adjacent-word-swap']);
 assert.equal(r.recover('dog cat',{...opts,allowRepair:false}).status,'no-valid-payload');
 const canonical='cat dog red blue bird';
 const q=mock({[canonical]:ok('aa')},{wordCount:5});
 for(const value of ['red blue bird cat dog','Red blue bird. Cat dog.']){
  const x=q.recover(value,opts);
  assert.equal(x.payload,'aa');
  assert.ok(x.repairKinds.includes('adjacent-clause-swap'));
 }
 const reversed=mock({'red blue bird cat dog':ok('aa')},{wordCount:5});
 assert.equal(reversed.recover(canonical,opts).payload,'aa');
 const equal=mock({'cat dog red blue':ok('aa')},{wordCount:4});
 assert.equal(equal.recover('red blue cat dog',opts).payload,'aa');
 assert.throws(()=>r.recover('dog cat',{repairProfile:'unknown'}),/Unknown repair profile/);
});
test('order profile shares the lexical budget and cannot return an early lexical success',()=>{
 const opts={repairProfile:'lexical-order-v2'};
 const r=mock({'cat dog':ok('aa'),'dog bat':ok('bb')});
 assert.equal(r.recover('bat dog').payload,'aa');
 assert.equal(r.recover('bat dog',opts).status,'payload-ambiguous');
 const same=mock({'cat dog':ok('aa'),'dog bat':ok('aa')}).recover('bat dog',opts);
 assert.equal(same.payload,'aa');
 assert.equal(same.validCandidates,2);
 assert.deepEqual(new Set(same.repairKinds),new Set(['single-letter-edit','adjacent-word-swap']));
 const budget=mock({'dog cat':ok('aa')},{maxCandidates:1}).recover('cat dog',opts);
 assert.equal(budget.status,'budget');
 assert.ok(!('payload' in budget));
 const direct=mock({'cat dog':ok('aa'),'dog cat':ok('bb')}).recover('cat dog',opts);
 assert.equal(direct.status,'normalized-payload');
 assert.equal(direct.payload,'aa');
});

test('homophones require a pinned vocabulary index and share the candidate union',()=>{
 const v=['pear','pair','dog','bear','bare'];
 const manifest={schema:'BFL-homophone-index/1',sourceVersion:'1.1.3',sourceSha256:'81917843c7f44ce2b094ac63873c2c7a4cf802040792c455ba3ca406891c3d22',
 vocabularySha256:createHash('sha256').update([...v].sort().join('\n')+'\n','ascii').digest('hex'),vocabularySize:v.length,pronouncedVocabularySize:v.length,
 alternatives:{pare:['pear','pair'],pear:['pair'],pair:['pear'],bear:['bare'],bare:['bear']}};
 const opts={repairProfile:'lexical-order-homophone-v3'};
 const r=mock({'pear dog':ok('aa')},{vocabulary:v,homophoneManifest:manifest});
 assert.equal(r.recover('pare dog').status,'no-valid-payload');
 assert.equal(r.recover('pare dog',opts).payload,'aa');
 assert.ok(r.recover('pare dog',opts).repairKinds.includes('homophone-substitution'));
 const ambiguous=mock({'pear dog':ok('aa'),'pair dog':ok('bb')},{vocabulary:v,homophoneManifest:manifest});
 assert.equal(ambiguous.recover('pare dog',opts).status,'payload-ambiguous');
 assert.equal(ambiguous.recover('pear dog',opts).status,'normalized-payload');
 assert.throws(()=>mock({}, {vocabulary:v,homophoneManifest:{...manifest,vocabularySha256:'0'.repeat(64)}}),/Wrong homophone vocabulary/);
 assert.throws(()=>mock({}).recover('cat dog',opts),/Homophone evidence required/);
});

const tinyGraph={start:'s',nodes:{
 s:{accept:false,edges:[{words:['cat','bat'],to:'a'}]},
 a:{accept:false,edges:[{words:['dog','bird'],to:'b'}]},
 b:{accept:true,edges:[{words:['red','blue'],to:'c'}]},
 c:{accept:true,edges:[]}
}};
test('grammar erasure enumeration exactly matches brute force insertion in a small language',()=>{
 const g=createGrammarRepairIndex(tinyGraph),v=['cat','bat','dog','bird','red','blue'];
 const sequences=n=>n===0?[[]]:sequences(n-1).flatMap(ws=>v.map(w=>[...ws,w]));
 for(const n of [1,2,3,4])for(const ws of sequences(n)){
  const expected=new Set();
  for(let i=0;i<=n;i++)for(const w of v){
   const candidate=[...ws.slice(0,i),w,...ws.slice(i)];
   if(g.accepts(candidate))expected.add(candidate.join(' '));
  }
  assert.deepEqual(new Set([...g.insertions(ws)].map(w=>w.join(' '))),expected);
 }
});
test('grammar-aware whole-word repairs preserve uniqueness and fail closed on overflow',()=>{
 const v=['cat','bat','dog','bird','red','blue'],g=createGrammarRepairIndex(tinyGraph);
 const manifest={schema:'BFL-homophone-index/1',sourceVersion:'1.1.3',sourceSha256:'81917843c7f44ce2b094ac63873c2c7a4cf802040792c455ba3ca406891c3d22',
 vocabularySha256:createHash('sha256').update([...v].sort().join('\n')+'\n','ascii').digest('hex'),vocabularySize:v.length,pronouncedVocabularySize:v.length,alternatives:{}};
 const settings={vocabulary:v,wordCount:3,grammarRepair:g,homophoneManifest:manifest};
 const opts={repairProfile:'grammar-erasure-v4'};
 const r=mock({'cat dog red':ok('aa')},settings);
 assert.equal(r.recover('cat red',opts).payload,'aa');
 assert.ok(r.recover('cat red',opts).repairKinds.includes('missing-word-insertion'));
 assert.equal(r.recover('cat dog odd red',opts).payload,'aa');
 assert.ok(r.recover('cat dog odd red',opts).repairKinds.includes('extra-word-deletion'));
 assert.equal(r.recover('cat red',{...opts,allowRepair:false}).status,'no-valid-payload');
 const ambiguous=mock({'cat dog red':ok('aa'),'cat bird red':ok('bb')},settings).recover('cat red',opts);
 assert.equal(ambiguous.status,'payload-ambiguous');assert.ok(!('payload' in ambiguous));
 const limited=mock({'cat dog red':ok('aa')},{...settings,maxCandidates:1}).recover('cat red',opts);
 assert.equal(limited.status,'budget');assert.ok(!('payload' in limited));
 assert.equal(r.recover('cat dog red',opts).status,'normalized-payload');
});

test('mixed-width repair index restricts story clauses to two and three words',()=>{
 const graph=structuredClone(tinyGraph);
 // The real frozen grammar has 2–6 word rows. A four-word clause must not
 // become an additional parse in the Compact23 story repair search.
 graph.nodes.c.edges.push({words:['pear'],to:'d'});
 graph.nodes.d={accept:true,edges:[]};
 const g=createGrammarRepairIndex(graph);
 assert.equal(g.accepts(['cat','dog','red']),true);
 assert.equal(g.accepts(['cat','dog','red','pear']),false);
 const tokens=['cat','red'];
 const exact=g.countInsertions(tokens);
 assert.deepEqual(exact,{count:2,exact:true});
 assert.deepEqual(g.countInsertions(tokens,{limit:1}),{count:2,exact:false});
 assert.deepEqual(new Set([...g.insertions(tokens)].map(ws=>ws.join(' '))),new Set(['cat dog red','cat bird red']));
 assert.throws(()=>g.countInsertions(tokens,{limit:0}),/Invalid census limit/);
 // The compiler and repair index should use the same snapshot.
 graph.start='d';
 assert.deepEqual(g.countInsertions(tokens),exact);
});
