import test from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {ARMS,storySelectionConfig,storyFixtures,selectStoryArms,storySelectionSummary} from '../experiments/mnemonic/story-selection.mjs';
const hash=x=>createHash('sha256').update(x).digest('hex');
const row=(index,s32,s33,localGain,d=.1)=>({index,status:'qualified',localGain,development:{semanticDelta:{32:s32,33:s33},distance:{32:d,33:d}}});
const pool=()=>Array.from({length:16},(_,i)=>row(i,-.1,-.1,0));
test('separate prospective splits and exact seed budget',()=>{
 const c=storySelectionConfig(),all=[];
 for(const seed of c.seeds)for(const [split,n] of [['gate',8],['development',16],['assessment',64]]){
  const xs=storyFixtures(seed,split,n,hash);assert.deepEqual(xs,storyFixtures(seed,split,n,hash));
  assert.deepEqual(xs.map(x=>x.length),[...Array(n).fill(64),...Array(n).fill(66)]);all.push(...xs);
 }
 assert.equal(all.length,1408);assert.equal(new Set(all).size,1408);
 assert.throws(()=>storyFixtures(1,'holdout',1,hash));
});
test('same eligible pool, local versus worst-width story objective, stability tie',()=>{
 const rows=pool();
 rows[1]=row(1,.9,-.2,.8);rows[2]=row(2,.02,.03,.1,.13);rows[3]=row(3,.02,.03,.2,.11);
 rows[4]={index:4,status:'rejected'};rows[5]={index:5,status:'no-op'};
 assert.deepEqual(selectStoryArms(rows,n=>{assert.equal(n,14);return 0;}),{random:0,'local-semantic':1,'story-semantic':3});
 // Tie anchors preserve the shared random choice; no extra retries.
 assert.deepEqual(selectStoryArms(pool(),()=>7),Object.fromEntries(ARMS.map(a=>[a,7])));
 assert.deepEqual(selectStoryArms(pool().map(r=>({index:r.index,status:'rejected'})),()=>{throw Error('unneeded draw');}),Object.fromEntries(ARMS.map(a=>[a,null])));
});
test('missing and shared choices retained in holdout paired summaries',()=>{
 const q={coherent:0,recallDistinctiveness:0,semanticDistinctiveness:.02},a=arm=>({arm,status:'qualified',id:'shared',development:{semanticDelta:{32:.03,33:.03}},mapping:{byWidth:{32:{meanNormalizedDistance:.1},33:{meanNormalizedDistance:.1}}},qualityDeltaByWidth:{32:q,33:q}});
 const r=storySelectionSummary([{seed:1,attempts:ARMS.map(a)},{seed:2,attempts:ARMS.map(arm=>({arm,status:'missing',id:null}))}]);
 assert.equal(r.byArm.random.missing,1);assert.equal(r.paired['story-semantic-minus-random'][32].distance.eligible,1);
 assert.equal(r.paired['story-semantic-minus-random'][32].pairs[0].sameId,true);
 assert.equal(r.paired['story-semantic-minus-random'][32].pairs[1].distanceDelta,null);
 assert.ok(Math.abs(r.byArm.random.byWidth[32].holdoutMinusDevelopment+.01)<1e-12);
});
