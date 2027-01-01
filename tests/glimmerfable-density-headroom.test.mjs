import test from 'node:test';
import assert from 'node:assert/strict';
import {checksumHeadroom,tailPairs,minimumTailScale,measure} from '../experiments/mnemonic/glimmerfable-density-headroom.mjs';
test('checksum headroom uses exact integer bit length, including negative and zero capacity',()=>{
 assert.equal(checksumHeadroom(1n<<272n,32),16);
 assert.equal(checksumHeadroom((1n<<272n)-1n,32),15);
 assert.equal(checksumHeadroom(1n,32),-256);
 assert.equal(checksumHeadroom(0n,32),null);
 assert.deepEqual([2,3,4,5,22,23].map(tailPairs),[0,0,1,1,10,10]);
});
test('uniform tail scaling respects integer boundaries and distinct degrees',()=>{
 assert.equal(minimumTailScale([100n],[6],[400n]),'2000');
 assert.equal(minimumTailScale([100n,100n],[6,8],[400n,801n]),'2001');
 assert.equal(minimumTailScale([100n],[6],[99n]),'1000');
 assert.equal(minimumTailScale([100n],[2],[101n]),null);
 assert.equal(minimumTailScale([0n],[6],[100n]),null);
});
test('opening-only scaling uses correct parity and the maximum shared requirement',()=>{
 const mass=[2n,4n,1n,2n],opening=[10n,20n];
 const a=measure(opening,mass,'one-per-two',[4,5],8);
 assert.deepEqual(a.capacities,['80','160']);
 assert.deepEqual(a.requiredOpening,[(1n<<261n).toString(),(1n<<269n).toString()]);
 const b=measure(opening,mass,'one-per-two',[4,6],8);
 assert.equal(b.requiredOpening[1],'20');
 assert.equal(b.requiredOpening[0],(1n<<266n).toString());
 assert.equal(b.feasible,false);
});
test('already feasible case requires no growth',()=>{
 const a=measure([1n<<280n,1n<<280n],[2n,4n,1n,2n],'one-per-two',[4,5],8);
 assert.equal(a.feasible,true);assert.deepEqual(a.openingScaleMilli,['1000','1000']);assert.equal(a.tailScaleMilli,'1000');
});

test('linear upper bound handles enormous finite requirements without arbitrary ceilings',()=>{
 const target=1n<<272n;
 assert.equal(minimumTailScale([1n],[4],[target]),String(target*1000n));
 assert.equal(minimumTailScale([1n],[6],[target]),String((1n<<136n)*1000n));
 assert.equal(minimumTailScale([100n,1n],[2,4],[99n,target]),String(target*1000n));
 assert.equal(minimumTailScale([100n,1n],[2,4],[101n,target]),null);
 assert.throws(()=>minimumTailScale([-1n],[4],[target]));
 assert.throws(()=>minimumTailScale([1n],[4],[0n]));
});
