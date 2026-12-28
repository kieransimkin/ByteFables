import test from 'node:test';
import assert from 'node:assert/strict';
import {compareEncodings,summarizeMapping,decomposeMapping,aggregateMapping} from '../experiments/mnemonic/encoding-stability.mjs';
test('exact story identity and token-level edits are separate',()=>{
 const same=compareEncodings('A cat.','A cat.');assert.deepEqual(same,{exact:true,tokenDistance:0,normalizedDistance:0,referenceTokens:2,candidateTokens:2});
 const replace=compareEncodings('A cat.','A dog.');assert.equal(replace.normalizedDistance,.5);
 const insert=compareEncodings('A cat.','A small cat.');assert.equal(insert.tokenDistance,1);assert.equal(insert.normalizedDistance,1/3);
 assert.equal(compareEncodings('A cat.','A  cat.').exact,false);assert.equal(compareEncodings('A cat.','A  cat.').tokenDistance,0);
 assert.equal(compareEncodings('A cat.','a cat!').tokenDistance,2);
 assert.deepEqual(summarizeMapping([same,replace]),{n:2,exact:1,changed:1,changedFraction:.5,meanNormalizedDistance:.25});
 assert.throws(()=>compareEncodings('','cat'));assert.throws(()=>summarizeMapping([]));
});

test('incumbent retention cannot masquerade as stability of new genomes',()=>{
 const row=(id,a,b)=>{const observations=[a,b].map(x=>({bytes:32,...x}));return {id,observations,byWidth:{32:summarizeMapping(observations)}};};
 const same=compareEncodings('A cat.','A cat.'),diff=compareEncodings('A cat.','A dog.');
 const base=row('base',same,same),novel=row('new',same,diff);
 const x=decomposeMapping([base,novel],'base',32);
 assert.equal(x.all.changedFraction,.25);assert.equal(x.nonIncumbent.changedFraction,.5);
 assert.equal(x.meanDistanceGivenChange,.5);assert.equal(x.incumbentSlots,1);
 const y=decomposeMapping([base],'base',32);
 assert.equal(y.nonIncumbent,null);assert.equal(y.meanDistanceGivenChange,null);
 const z=aggregateMapping([x,y]);
 assert.equal(z.all.changedFraction,.125);assert.equal(z.nonIncumbent.changedFraction,.5);assert.equal(z.seedsWithNonIncumbents,1);assert.equal(z.seeds,2);
 const whitespace=row('other',same,compareEncodings('A cat.','A  cat.'));
 assert.equal(decomposeMapping([whitespace],'base',32).meanDistanceGivenChange,0);
});
