import test from 'node:test';
import assert from 'node:assert/strict';
import {capacity} from '../experiments/mnemonic/mutation-exposure.mjs';
import {verifyPlannedExposure} from '../experiments/mnemonic/verify-exposure-budget-receipts.mjs';
const A=50935274n,B=513866552n,da=1188608n,db=0n;
const qualification={shortRadix:String(A),longRadix:String(B)};
const plan={affectedShortClauses:String(da),affectedLongClauses:String(db),fullRankExposure:[0.21031476723998854,0.24673552319909825]};
function fixture(){
 const receipts=[23,24].map(w=>{
  const total=capacity(A,B,w),hit=total-capacity(A-da,B-db,w);
  return {shortClauses:String(A),longClauses:String(B),affectedShortClauses:String(da),affectedLongClauses:String(db),storyCapacity:String(total),affectedStories:String(hit),fullRankExposure:Number(hit)/Number(total)};
 });
 return {exposure:receipts.map(r=>r.fullRankExposure),pool:[{exposure:structuredClone(receipts)},{exposure:structuredClone(receipts)}]};
}
test('accept exact counts and cross-language rounding from the failed aggregate',()=>{
 const c=fixture();
 assert.deepEqual(c.exposure,[0.21031476723998851,0.24673552319909822]);
 assert.notDeepEqual(c.exposure,plan.fullRankExposure);
 assert.deepEqual(verifyPlannedExposure(c,plan,qualification),c.pool[0].exposure);
});
test('reject altered integer counts even if rounded probabilities unchanged',()=>{
 for(const k of ['affectedStories','storyCapacity','affectedShortClauses','shortClauses']){
  const c=fixture();c.pool[1].exposure[0][k]=String(BigInt(c.pool[1].exposure[0][k])+1n);
  assert.throws(()=>verifyPlannedExposure(c,plan,qualification),/Exact exposure receipt mismatch/);
 }
});
test('reject inconsistent recorded ratio and material planning errors',()=>{
 const c=fixture();c.exposure[0]=plan.fullRankExposure[0];
 assert.throws(()=>verifyPlannedExposure(c,plan,qualification),/Locked probability mismatch/);
 assert.throws(()=>verifyPlannedExposure(fixture(),{...plan,fullRankExposure:[plan.fullRankExposure[0]+1e-10,plan.fullRankExposure[1]]},qualification),/Planning probability mismatch/);
 assert.throws(()=>verifyPlannedExposure(fixture(),{...plan,fullRankExposure:[NaN,plan.fullRankExposure[1]]},qualification));
});
