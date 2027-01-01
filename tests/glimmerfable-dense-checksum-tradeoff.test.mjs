import test from 'node:test';
import assert from 'node:assert/strict';
import {minimumTailScale,growthGrid} from '../experiments/mnemonic/glimmerfable-dense-checksum-tradeoff.mjs';
const c=(capacity,target,pairs,openingMultiplier=1n)=>({capacity,target,pairs,openingMultiplier});
test('exact tail scaling finds the first feasible permille',()=>{
 assert.equal(minimumTailScale([c(100n,400n,2)]),2000n);
 assert.equal(minimumTailScale([c(100n,401n,2)]),2003n);
 assert.equal(minimumTailScale([c(100n,401n,2,4n)]),1002n);
 assert.equal(minimumTailScale([c(100n,100n,2)]),1000n);
});
test('joint constraints include the stricter payload and fixed opening-only rows',()=>{
 assert.equal(minimumTailScale([c(10n,20n,1),c(10n,90n,2)]),3000n);
 assert.equal(minimumTailScale([c(10n,20n,0)]),null);
 assert.equal(minimumTailScale([c(10n,20n,0,2n),c(10n,20n,1)]),2000n);
});
test('large integer bounds do not use floating-point or arbitrary search ceilings',()=>{
 const target=1n<<300n;
 assert.equal(minimumTailScale([c(1n,target,1)]),1000n*target);
 assert.throws(()=>minimumTailScale([c(0n,1n,1)]));
});
test('growth grid uses exact pair counts for odd and even schedules',()=>{
 const total=Array(25).fill(1n<<280n),grid=growthGrid(total);
 assert.equal(grid.length,9);assert.equal(grid[0].rows.length,9);
 assert.deepEqual(grid[0].words,[21,22]);assert.equal(grid[0].rows[0].tailScalePermille,'1000');
 assert.ok(BigInt(grid[1].rows[0].tailScalePermille)>1000n);
 assert.ok(BigInt(grid[1].rows[1].tailScalePermille)<=BigInt(grid[1].rows[0].tailScalePermille));
});
