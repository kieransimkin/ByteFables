import test from 'node:test';
import assert from 'node:assert/strict';
import {compareStories,auditPublicBank,auditStudyForms,possibleIntrusions} from '../experiments/mnemonic/cross-story-interference.mjs';
test('surface comparisons distinguish identical clauses, one substitution, shared types and occurrences',()=>{
 const a=compareStories('Cats ran. Dogs barked. Cats ran.','Cats ran. Dogs slept. Birds sang.');
 assert.equal(a.sharedWordTypes,3);assert.equal(a.sharedClauseTypes,1);
 assert.equal(a.oneWordClausePairs,1);assert.equal(a.wordOverlapFraction, (5/6+3/6)/2);
 assert.equal(compareStories('Cats ran.','Ran cats.').oneWordClausePairs,0);
 assert.equal(compareStories('Cats ran.','Cats.').oneWordClausePairs,0);
 assert.throws(()=>compareStories('Cats 2.','Cats ran.'),/Unsupported/);
});
const items=[
 {id:'a',position:1,codec:'compact23',text:'Cats ran. Dogs slept.'},
 {id:'b',position:2,codec:'control24',text:'Cats sang. Foxes hid.'},
 {id:'c',position:3,codec:'compact23',text:'Dogs slept. Birds flew.'}
];
test('possible source membership preserves target precedence, ambiguity and missingness',()=>{
 const x=possibleIntrusions(items,'b','Cats ran. Dogs slept. Birds flew. Dragons danced.');
 assert.deepEqual(x.words,{target:1,earlierOnly:1,laterOnly:2,bothDirections:2,notInForm:2,uniqueDonor:3,multipleDonors:2});
 assert.deepEqual(x.segmentsByPeriod,{target:0,earlierOnly:1,laterOnly:1,bothDirections:1,notInForm:1,uniqueDonor:2,multipleDonors:1});
 assert.equal(possibleIntrusions(items,'b',null).status,'skipped');
 assert.equal(possibleIntrusions(items,'b','  ').status,'blank');
 assert.equal(possibleIntrusions(items,'b','Cats 2').status,'unsupported');
 assert.equal(possibleIntrusions(items,'b','Cats cats cats.').words.target,3);
 assert.throws(()=>possibleIntrusions(items,'unknown','Cats.'));
 assert.throws(()=>possibleIntrusions([items[0],items[0]],'a','Cats.'));
 assert.ok(!JSON.stringify(x).includes('Dogs'));
});
test('study census includes each planned pair once per form, separated by lag and codec',()=>{
 const a=auditStudyForms([{items},{items}]);
 assert.equal(a.forms,2);assert.equal(a.byCodec.compact23.pairs,2);assert.equal(a.byCodec.mixed.pairs,4);assert.equal(a.byCodec.control24.meanWordOverlapFraction,null);
 assert.equal(a.byLearningLag[1].pairs,4);assert.equal(a.byLearningLag[2].pairs,2);
});
test('bank census never compares two encodings of the same payload or across splits',()=>{
 const bank={schema:'BFL-paraphrase-bank/1',sourceRun:51981473040,groups:Array.from({length:32},(_,i)=>({
  groupId:i.toString(16).padStart(24,'0'),split:i<8?'screen':'holdout',
  stories:['compact23','control24'].map((codec,k)=>({codec,story:Array.from({length:k?24:23},()=>String.fromCharCode(97+i%26)).join(' ')+'.'}))
 }))};
 const a=auditPublicBank(bank);
 assert.equal(a.results.screen.compact23.pairs,28);assert.equal(a.results.screen.mixed.pairs,56);
 assert.equal(a.results.holdout.compact23.pairs,276);assert.equal(a.results.holdout.mixed.pairs,552);
 assert.equal(a.results.screen.mixed.total[0],0);
});
