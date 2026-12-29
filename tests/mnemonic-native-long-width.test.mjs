import test from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {longConfig,longFixtures,longMapping,longSummary} from '../experiments/mnemonic/native-long-width.mjs';
const hash=x=>createHash('sha256').update(x).digest('hex');
test('long fixtures are deterministic, complete and disjoint',()=>{
 const c=longConfig(),all=[];
 for(const seed of c.seeds)for(const split of ['gate','assessment']){
  const n=split==='gate'?8:16,x=longFixtures(seed,split,n,hash);
  assert.deepEqual(x,longFixtures(seed,split,n,hash));assert.equal(x.length,n*2);
  assert.deepEqual(x.map(s=>s.length),[...Array(n).fill(512),...Array(n).fill(528)]);all.push(...x);
 }
 assert.equal(all.length,384);assert.equal(new Set(all).size,384);
});
test('long mapping retains correct denominators and rejects wrong widths',()=>{
 const f=longFixtures(1,'gate',1,hash),ref=[Array(163).fill('a').join(' '),Array(168).fill('b').join(' ')],cand=[ref[0].replace('a','c'),ref[1]];
 const m=longMapping(f,ref,cand);assert.equal(m.byWidth[256].meanNormalizedDistance,1/163);assert.equal(m.byWidth[264].exact,1);
 assert.throws(()=>longMapping(f,ref,[cand[0],'b']));assert.throws(()=>longMapping([f[0],f[0]],ref,cand));
});
test('matched summary keeps failed slots and null contrasts',()=>{
 const c=longConfig(),r=(seed,fail)=>({seed,modes:c.modes.map((mode,i)=>({mode,attempts:c.operators.map(operator=>({operator,id:mode+operator,edit:{changedRanks:2},status:fail&&i===2?'rejected':'qualified',mapping:{byWidth:Object.fromEntries(c.widths.map(w=>[w,{meanNormalizedDistance:.1-i*.01,changedFraction:1}]))}}))}))});
 const s=longSummary([r(1,false),r(2,true)]),d=s.paired['payload-block-spread-minus-native-spread'].rotation[256];
 assert.equal(d.distance.eligible,1);assert.equal(d.distance.missing,1);assert.equal(d.distance.improved,1);assert.equal(d.pairs[1].distanceDelta,null);
 assert.equal(s.byMode['payload-block-spread'].rotation.rejected,1);
 const bad=r(3,false);bad.modes[1].attempts[0].edit.changedRanks=3;assert.throws(()=>longSummary([bad]));
});
