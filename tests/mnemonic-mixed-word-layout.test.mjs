import test from 'node:test';
import assert from 'node:assert/strict';
import {uniqueSegmentation} from '../experiments/mnemonic/mixed-word-layout.mjs';
const row=(words,accepted)=>({words,rankWords:xs=>accepted.includes(xs.join(' '))?0n:null});
test('unique segmentation rejects ambiguity before checksums',()=>{
 const rows=[row(2,['red cat','blue dog','cat blue']),row(3,['red cat blue','dog red cat'])];
 assert.deepEqual(uniqueSegmentation(['red','cat','blue','dog'],rows),{status:'unique',canonical:'Red cat. Blue dog.'});
 assert.equal(uniqueSegmentation(['red','cat','blue'],rows).status,'unique');
 assert.equal(uniqueSegmentation(['red','cat','blue','dog','red','cat'],rows).status,'ambiguous');
 assert.equal(uniqueSegmentation(['red','frog'],rows).status,'invalid');
 assert.equal(uniqueSegmentation(['Red','cat'],rows).status,'invalid');
});
test('dynamic programming agrees with exhaustive splitting',()=>{
 const rows=[row(2,['a a','a b','b a']),row(3,['a a b','b a a'])];
 function count(xs){if(!xs.length)return 1;return rows.reduce((n,r)=>n+(xs.length>=r.words&&r.rankWords(xs.slice(0,r.words))!==null?count(xs.slice(r.words)):0),0);}
 for(let n=1;n<=10;n++)for(let i=0;i<2**n;i++){
  const xs=i.toString(2).padStart(n,'0').split('').map(x=>x==='0'?'a':'b');
  const k=count(xs);assert.equal(uniqueSegmentation(xs,rows).status,k===0?'invalid':k===1?'unique':'ambiguous');
 }
});
