import test from 'node:test';
import assert from 'node:assert/strict';
import {createDevelopmentScorer} from '../experiments/mnemonic/development-score-cache.mjs';

const panels=Object.fromEntries(['development-a','development-b'].map(p=>[p,
 [32,33].flatMap(w=>Array.from({length:4},(_,i)=>i.toString(16).repeat(w*2)))]));
const story=x=>[x,...Array(x.length===64?22:23).fill('word')].join(' ');
const scores=text=>({coherent:.5,absurd:Number(text[0])/10,diligent:.7});
function compile(genome){
 return {run(op,[x]){
  if(op==='encode')return {value:{tag:'some',value:story(x)}};
  assert.equal(op,'decode');
  return {value:genome.fail?{tag:'none'}:{tag:'some',value:x.split(' ')[0]}};
 }};
}
function uncached(){
 return Object.fromEntries(Object.entries(panels).map(([p,xs])=>[p,
  Object.fromEntries([32,33].map(w=>{
   const rows=xs.filter(x=>x.length===w*2).map(x=>scores(story(x)));
   return [w,Object.fromEntries(['coherent','absurd','diligent'].map(k=>[k,rows.reduce((a,r)=>a+r[k],0)/rows.length]))];
  }))]));
}
test('exact panel means and per-candidate recovery with shared scores',()=>{
 const c=createDevelopmentScorer({compile,score:scores});
 assert.deepEqual(c.evaluate({},panels),uncached());
 assert.deepEqual(c.evaluate({},panels),uncached());
 assert.deepEqual(c.stats(),{compileAttempts:2,encodeAttempts:32,decodeAttempts:32,recoveredStories:32,
  qualityRequests:32,qualityEvaluations:8,cacheHits:24,evictions:0,cacheEntries:8,maxEntries:1024});
});
test('cache hits never bypass recovery failures',()=>{
 const c=createDevelopmentScorer({compile,score:scores});
 c.evaluate({},panels);
 assert.throws(()=>c.evaluate({fail:true},panels));
 const s=c.stats();
 assert.equal(s.encodeAttempts,17);assert.equal(s.decodeAttempts,17);
 assert.equal(s.recoveredStories,16);assert.equal(s.qualityRequests,16);
});
test('bounded LRU does not change scores or share models',()=>{
 const c=createDevelopmentScorer({compile,score:scores,maxEntries:2});
 assert.deepEqual(c.evaluate({},panels),uncached());
 assert.equal(c.stats().cacheEntries,2);assert.equal(c.stats().evictions,14);
 const other=createDevelopmentScorer({compile,score:()=>({coherent:.1,absurd:.2,diligent:.3})});
 assert.equal(other.evaluate({},panels)['development-a'][32].coherent,.1);
 assert.equal(other.stats().qualityEvaluations,8);
});
test('invalid quality values never enter the cache',()=>{
 const c=createDevelopmentScorer({compile,score:()=>({coherent:NaN,absurd:0,diligent:0})});
 assert.throws(()=>c.evaluate({},panels),/Invalid quality score/);
 assert.equal(c.stats().cacheEntries,0);assert.equal(c.stats().qualityEvaluations,1);
});
test('invalid fixture widths and word counts are rejected',()=>{
 const c=createDevelopmentScorer({compile,score:scores});
 assert.throws(()=>c.evaluate({}, {...panels,'development-b':[]}));
 const broken=createDevelopmentScorer({compile:()=>({run(op,[x]){
  return {value:{tag:'some',value:op==='encode'?x:x}};
 }}),score:scores});
 assert.throws(()=>broken.evaluate({},panels));
 assert.equal(broken.stats().qualityRequests,0);
});
