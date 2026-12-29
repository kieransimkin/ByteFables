import test from 'node:test';
import assert from 'node:assert/strict';
import {countClauses,clauseCounts,exactExposure,capacity,traceStory,observedExposure,positionKey,fixtures} from '../experiments/mnemonic/mutation-exposure.mjs';
import {unrankWeightedDistinct} from '../experiments/mnemonic/weighted-permutation.mjs';
import {createHash} from 'node:crypto';
const graph={start:'s',nodes:{s:{accept:false,edges:[{words:['a','b'],to:'x'}]},x:{accept:false,edges:[{words:['c','d'],to:'y'}]},y:{accept:true,edges:[{words:['e','f'],to:'z'}]},z:{accept:true,edges:[]}}};
const resources=[{sentence:0,graph}],e={sentence:0,node:'x',index:0,rank:1,before:'d'},f={sentence:0,node:'s',index:0,rank:1,before:'b'};
test('exact length path count and overlapping exclusions',()=>{
 assert.deepEqual(clauseCounts(resources),[4n,8n]);assert.deepEqual(clauseCounts(resources,[e]),[2n,4n]);assert.deepEqual(clauseCounts(resources,[e,f]),[1n,2n]);assert.equal(countClauses(graph,0,1,[e]),0n);
});
test('union exposure agrees with exhaustive nonrepeating story enumeration',()=>{
 for(const W of [4,5,6]){
  const q=exactExposure(resources,[e,f],W),C=capacity(4n,8n,W);
  let hits=0n;for(let r=0n;r<C;r++){const items=unrankWeightedDistinct(4n,8n,2,3,W,r);if(items.some(i=>i!==0n&&i!==4n&&i!==5n))hits++;}
  assert.equal(BigInt(q.affectedStories),hits);assert.equal(BigInt(q.storyCapacity),C);
 }
});
test('trace uses exact grammar position, not word string alone',()=>{
 const a=traceStory(resources,'A c. B d e.'),b=traceStory(resources,'A c.');
 assert.ok(a.has(positionKey(0,'x',0,1)));assert.ok(!b.has(positionKey(0,'x',0,1)));
 assert.deepEqual(observedExposure([a,b],[e,f]),{n:2,hit:1,perEdit:[1,1]});
 assert.throws(()=>traceStory(resources,'A f.'));
});
test('fresh fixture count and unique identities',()=>{
 const hash=x=>createHash('sha256').update(x).digest('hex'),xs=fixtures(hash);assert.equal(xs.length,1024);assert.equal(new Set(xs).size,1024);
});
