import test from 'node:test';
import assert from 'node:assert/strict';
import {countClauses,clauseCounts,exactExposure,capacity,traceStory,observedExposure,positionKey,fixtures,frameBounds} from '../experiments/mnemonic/mutation-exposure.mjs';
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

test('empty edits have no exposure, single and joint counts obey union bounds',()=>{
 for(const W of [4,5,6]){
  const empty=exactExposure(resources,[],W),one=exactExposure(resources,[e],W),two=exactExposure(resources,[f],W),both=exactExposure(resources,[e,f],W);
  assert.equal(empty.affectedStories,'0');assert.equal(empty.fullRankExposure,0);
  const x=BigInt(one.affectedStories),y=BigInt(two.affectedStories),z=BigInt(both.affectedStories);
  assert.ok(z>=x&&z>=y&&z<=x+y);
 }
});
test('frame cardinality bounds are conservative and exact integers',()=>{
 const F=1n<<288n,P=1n<<256n,C=F+10n;
 const b=frameBounds({storyCapacity:String(C),affectedStories:'15'},32);
 assert.deepEqual(b,{allocatedFrameCount:String(F),lowerAffectedFrameCount:'5',upperAffectedFrameCount:'15',nativeUpperAffectedPayloadCount:'15'});
 assert.equal(frameBounds({storyCapacity:String(C),affectedStories:String(C)},32).nativeUpperAffectedPayloadCount,String(P));
 assert.throws(()=>frameBounds({storyCapacity:String(F-1n),affectedStories:'0'},32));
});
