import test from 'node:test';
import assert from 'node:assert/strict';
import {MODES,nativeAllocationSummary} from '../experiments/mnemonic/native-allocation-summary.mjs';
const goals=['coherent','recallDistinctiveness','semanticDistinctiveness'];
const q=x=>({bySize:Object.fromEntries([32,33].map(w=>[w,Object.fromEntries(goals.map(k=>[k,x]))]))});
const run=(seed,reject=false)=>({seed,modes:MODES.map((mode,i)=>({mode,baseline:q(.5+i*.05),attempts:['rotation','transposition'].map(operator=>({operator,id:mode+operator,status:reject&&i===2?'rejected':'qualified',edit:{changedRanks:operator==='rotation'?4:2},mapping:{byWidth:{32:{meanNormalizedDistance:.2-i*.025},33:{meanNormalizedDistance:.2-i*.025}}},quality:q(.6+i*.05),qualityDeltaByWidth:Object.fromEntries([32,33].map(w=>[w,Object.fromEntries(goals.map(k=>[k,.1]))]))}))}))});
test('match absolute baseline and candidate quality separately from change',()=>{
 const s=nativeAllocationSummary([run(1),run(2,true)]);
 const a=s.paired['payload-block-spread-minus-native-spread'][32];
 assert.ok(Math.abs(a.baselineQualityDelta.coherent-.1)<1e-12);
 assert.equal(a.byOperator.rotation.distance.eligible,1);
 assert.equal(a.byOperator.rotation.distance.missing,1);
 assert.equal(a.byOperator.rotation.distance.improved,1);
 assert.ok(Math.abs(a.byOperator.rotation.absoluteQualityDelta.coherent-.1)<1e-12);
 assert.equal(a.byOperator.rotation.qualityChangeDelta.coherent,0);
 assert.equal(a.byOperator.rotation.pairs[1].distanceDelta,null);
});
test('different edits across allocations fail',()=>{
 const r=run(1);r.modes[1].attempts[0].edit.changedRanks=5;assert.throws(()=>nativeAllocationSummary([r]));
});
