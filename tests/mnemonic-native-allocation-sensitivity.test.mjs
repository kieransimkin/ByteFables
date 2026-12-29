import test from 'node:test';
import assert from 'node:assert/strict';
import {seedSensitivity,jointTradeoff,analyzeShort,analyzeLong} from '../experiments/mnemonic/native-allocation-sensitivity.mjs';
import {MODES,nativeAllocationSummary} from '../experiments/mnemonic/native-allocation-summary.mjs';
import {longSummary} from '../experiments/mnemonic/native-long-width.mjs';
const near=(a,b)=>assert.ok(Math.abs(a-b)<1e-12);
test('seed-level leave-one-out and missing bounds, no imputed observed mean',()=>{
 const r=seedSensitivity([.3,-.1,null]);
 assert.equal(r.eligible,2);assert.equal(r.missing,1);near(r.mean,.1);
 near(r.leaveOneOut.min,-.1);near(r.leaveOneOut.max,.3);
 near(r.hypotheticalAllSeedMeanBounds.min,-.8/3);near(r.hypotheticalAllSeedMeanBounds.max,1.2/3);
 assert.equal(seedSensitivity([null]).mean,null);assert.equal(seedSensitivity([.1]).leaveOneOut,null);
 assert.deepEqual(seedSensitivity([null],2).hypotheticalAllSeedMeanBounds,{min:-2,max:2});
 assert.throws(()=>seedSensitivity([1.1]));
});
test('joint dominance respects favorable orientation and no epsilon tuning',()=>{
 assert.deepEqual(jointTradeoff([[.1,0,0,0],[-.1,0,0,0],[0,0,0,0],[.1,-.1,0,0],null]),{treatmentDominates:1,controlDominates:1,tied:1,tradeoff:1,missing:1});
});
const goals=['coherent','recallDistinctiveness','semanticDistinctiveness'];
const q=x=>({bySize:Object.fromEntries([32,33].map(w=>[w,Object.fromEntries(goals.map(k=>[k,x]))]))});
const runs=[1,2].map(seed=>({seed,modes:MODES.map((mode,i)=>({mode,baseline:q(.5+i*.05),attempts:['rotation','transposition'].map(operator=>({operator,id:mode+operator,status:seed===2&&i===2?'rejected':'qualified',edit:{changedRanks:2},mapping:{byWidth:{32:{meanNormalizedDistance:.2-i*.025},33:{meanNormalizedDistance:.2-i*.025}}},quality:q(.6+i*.05),qualityDeltaByWidth:Object.fromEntries([32,33].map(w=>[w,Object.fromEntries(goals.map(k=>[k,.1]))]))}))}))}));
test('short analysis separates baseline, absolute and change quality; preserves missing pairs',()=>{
 const r={runs,...nativeAllocationSummary(runs)},a=analyzeShort(r)['payload-block-spread-minus-native-spread'][32];
 near(a.baseline.coherent.mean,.1);near(a.operators.rotation.stability.mean,.05);
 near(a.operators.rotation.absoluteQuality.coherent.mean,.1);near(a.operators.rotation.qualityChange.coherent.mean,0);
 assert.equal(a.operators.rotation.stability.missing,1);
 assert.equal(a.operators.rotation.jointAbsoluteTradeoff.treatmentDominates,1);
 assert.equal(a.operators.rotation.jointAbsoluteTradeoff.missing,1);
 r.baselineQuality['native-spread'][32].coherent=0;assert.throws(()=>analyzeShort(r));
});
test('long analysis never extrapolates quality scores',()=>{
 const longRuns=runs.map(r=>({seed:r.seed,modes:r.modes.map((m,i)=>({mode:m.mode,attempts:m.attempts.map(a=>({operator:a.operator,id:a.id,status:a.status,edit:a.edit,mapping:{byWidth:{256:{meanNormalizedDistance:.2-i*.025,changedFraction:1},264:{meanNormalizedDistance:.2-i*.025,changedFraction:1}}}}))}))}));
 const a=analyzeLong({runs:longRuns,...longSummary(longRuns)})['payload-block-spread-minus-native-spread'].rotation[256];
 near(a.stability.mean,.05);assert.equal(a.stability.missing,1);assert.equal(a.unchangedFraction.mean,0);assert.equal(Object.hasOwn(a,'absoluteQuality'),false);
});
