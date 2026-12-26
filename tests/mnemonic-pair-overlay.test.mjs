import test from 'node:test';
import assert from 'node:assert/strict';
import {overlayPairs} from '../experiments/mnemonic/pair-overlay.mjs';
import {compileCountedGrammar} from '../experiments/mnemonic/counted-grammar.mjs';
import {checkLanguageInclusion} from '../experiments/mnemonic/grammar-language-policy.mjs';
const base={start:'root',nodes:{
 root:{accept:false,edges:[{words:['red','blue'],to:'subject'},{words:['cats'],to:'action'},{words:['sing'],to:'end'}]},
 subject:{accept:false,edges:[{words:['cats','dogs'],to:'action'}]},
 action:{accept:false,edges:[{words:['sing','dance'],to:'end'}]},end:{accept:true,edges:[]}
}};
function enumerate(graph){
 const g=compileCountedGrammar('fixture',graph),all=new Set();
 for(const row of g.rows)for(let i=0n;i<row.capacity;i++){
  const words=row.unrankWords(i);assert.equal(row.rankWords(words),i);
  const text=words.join(' ');assert.ok(!all.has(text));all.add(text);
 }
 return all;
}
test('exact overlapping pair union preserves prefixes, existing words and longer clauses',()=>{
 const groups=[{id:'colour',first:['red','blue'],second:['cats','lanterns']},{id:'other',first:['red','cats'],second:['sing','cats']},{id:'third',first:['sing','slowly'],second:['cats','sing']}];
 const old=JSON.stringify(base),expected=enumerate(base);
 for(const g of groups)for(const x of g.first)for(const y of g.second)expected.add(x+' '+y);
 const result=overlayPairs(base,groups);
 assert.deepEqual(enumerate(result),expected);
 assert.ok(checkLanguageInclusion(base,[result]).included);
 assert.equal(JSON.stringify(base),old);
 assert.ok(enumerate(result).has('red cats sing'));assert.ok(enumerate(result).has('red cats'));assert.ok(enumerate(result).has('sing'));
 assert.deepEqual(overlayPairs(base,groups),result);
});
test('duplicate group IDs and malformed words fail closed',()=>{
 const g={id:'a',first:['red'],second:['cats']};
 assert.throws(()=>overlayPairs(base,[g,g]),/Invalid pair overlay group/);
 assert.throws(()=>overlayPairs(base,[{...g,first:['red','red']}]),/Invalid pair overlay group/);
 assert.throws(()=>overlayPairs(base,[]),/Invalid pair overlay groups/);
});
test('many small overlapping languages agree with explicit finite-set union',()=>{
 let seed=123;
 const rand=n=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed%n;};
 const ws=['red','blue','cats','dogs','sing','dance','lanterns','slowly'];
 for(let i=0;i<40;i++){
  const groups=Array.from({length:1+rand(5)},(_,j)=>({id:'group'+j,first:[...new Set(Array.from({length:1+rand(5)},()=>ws[rand(ws.length)]))],second:[...new Set(Array.from({length:1+rand(5)},()=>ws[rand(ws.length)]))]}));
  const expected=enumerate(base);for(const g of groups)for(const x of g.first)for(const y of g.second)expected.add(x+' '+y);
  assert.deepEqual(enumerate(overlayPairs(base,groups)),expected);
 }
});
