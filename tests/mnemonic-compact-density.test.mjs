import test from 'node:test';
import assert from 'node:assert/strict';
import {compactCapacity,requiredMixedPairs} from '../experiments/mnemonic/compact-density.mjs';
test('exact and cumulative capacity count all ordered clause sequences',()=>{
 const rows=[{words:2,capacity:2n},{words:3,capacity:3n}];
 assert.equal(compactCapacity(rows,5),12n);
 assert.equal(compactCapacity(rows,5,{through:true}),21n);
 assert.equal(requiredMixedPairs(rows,5,4,{through:false}),3n);
 assert.equal(requiredMixedPairs([{words:2,capacity:2n}],3,4,{through:false}),null);
});
test('frozen wide fusion counts establish exact 23-word barrier',()=>{
 const rows=[{words:2,capacity:24028583n},{words:3,capacity:513866552n},{words:4,capacity:14649182084n},{words:5,capacity:340569791181n},{words:6,capacity:289682817255n}];
 const T=2n**288n;
 assert.ok(compactCapacity(rows,23,{through:true})<T);
 assert.equal(requiredMixedPairs(rows,23,288),49437633n);
 assert.ok(compactCapacity(rows,23,{through:true,pairs:49437633n})>=T);
 assert.ok(compactCapacity(rows,23,{through:true,pairs:49437632n})<T);
});
