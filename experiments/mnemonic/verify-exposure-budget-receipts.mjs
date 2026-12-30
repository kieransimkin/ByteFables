// Exact counts are authoritative; independently rounded probability displays
// in the Python planning ledger need not be bit-identical to Number(a)/Number(b).
import assert from 'node:assert/strict';
import {capacity} from './mutation-exposure.mjs';
const uint=s=>{
 assert.ok(typeof s==='string'&&/^(0|[1-9][0-9]*)$/.test(s),'Noncanonical exact count');
 return BigInt(s);
};
export function verifyPlannedExposure(cell,plan,qualification){
 const A=uint(qualification.shortRadix),B=uint(qualification.longRadix);
 const da=uint(plan.affectedShortClauses),db=uint(plan.affectedLongClauses);
 assert.ok(da<=A&&db<=B,'Affected clause count exceeds language');
 assert.equal(cell.exposure.length,2);assert.equal(plan.fullRankExposure.length,2);
 assert.equal(cell.pool.length,2);
 const expected=[23,24].map((W,i)=>{
  const total=capacity(A,B,W),hit=total-capacity(A-da,B-db,W);
  assert.ok(total>0n&&hit>=0n&&hit<=total);
  const actual=Number(hit)/Number(total),rounded=plan.fullRankExposure[i];
  assert.ok(Number.isFinite(actual)&&Number.isFinite(rounded)&&rounded>=0&&rounded<=1);
  assert.ok(Math.abs(actual-rounded)<=1e-14*Math.max(actual,rounded),'Planning probability mismatch');
  return {shortClauses:String(A),longClauses:String(B),affectedShortClauses:String(da),affectedLongClauses:String(db),storyCapacity:String(total),affectedStories:String(hit),fullRankExposure:actual};
 });
 // All recorded receipts remain exact JS values, including between candidates.
 assert.deepEqual(cell.exposure,expected.map(x=>x.fullRankExposure),'Locked probability mismatch');
 for(const p of cell.pool)assert.deepEqual(p.exposure,expected,'Exact exposure receipt mismatch');
 return expected;
}
