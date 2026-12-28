import test from 'node:test';
import assert from 'node:assert/strict';
import {compareEncodings,summarizeMapping} from '../experiments/mnemonic/encoding-stability.mjs';
test('exact story identity and token-level edits are separate',()=>{
 const same=compareEncodings('A cat.','A cat.');assert.deepEqual(same,{exact:true,tokenDistance:0,normalizedDistance:0,referenceTokens:2,candidateTokens:2});
 const replace=compareEncodings('A cat.','A dog.');assert.equal(replace.normalizedDistance,.5);
 const insert=compareEncodings('A cat.','A small cat.');assert.equal(insert.tokenDistance,1);assert.equal(insert.normalizedDistance,1/3);
 assert.equal(compareEncodings('A cat.','A  cat.').exact,false);assert.equal(compareEncodings('A cat.','A  cat.').tokenDistance,0);
 assert.equal(compareEncodings('A cat.','a cat!').tokenDistance,2);
 assert.deepEqual(summarizeMapping([same,replace]),{n:2,exact:1,changed:1,changedFraction:.5,meanNormalizedDistance:.25});
 assert.throws(()=>compareEncodings('','cat'));assert.throws(()=>summarizeMapping([]));
});
