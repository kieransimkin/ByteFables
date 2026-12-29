import test from 'node:test';
import assert from 'node:assert/strict';
import {transposeWordRanks,describeRankEdit,sparseRankSummary} from '../experiments/mnemonic/sparse-rank-operators.mjs';
const ref={program:{example:1},resources:{sentences:[{graph:{nodes:{a:{edges:[{words:['a','b','c','d']},{words:['e','f']}]}}}}]}};
test('swap exactly two ranks without changing reference, cardinality or program',()=>{
 const draws=[0,1,2],g=transposeWordRanks(ref,n=>{const x=draws.shift();assert.ok(x<n);return x;});
 assert.deepEqual(g.resources.sentences[0].graph.nodes.a.edges[0].words,['a','d','c','b']);
 assert.deepEqual(ref.resources.sentences[0].graph.nodes.a.edges[0].words,['a','b','c','d']);
 assert.deepEqual(describeRankEdit(ref,g,'transposition'),{sentence:0,node:'a',index:0,wordsBefore:4,wordsAfter:4,positions:[1,3],changedRanks:2});
 assert.equal(describeRankEdit(ref,ref,'transposition'),null);
});
test('reject deletions, longer permutations and unrelated edits',()=>{
 for(const words of [['a','b','c'],['b','c','a','d'],['x','b','c','d']]){
  const g=structuredClone(ref);g.resources.sentences[0].graph.nodes.a.edges[0].words=words;assert.throws(()=>describeRankEdit(ref,g,'transposition'));
 }
 const g=transposeWordRanks(ref,()=>0);g.program.example=2;assert.throws(()=>describeRankEdit(ref,g,'transposition'));
});
test('two-word edge has identical rotation and swap',()=>{
 const g=transposeWordRanks(ref,n=>n===2?1:0);
 // First draw chooses the second edge; both possible position orders swap it.
 assert.equal(describeRankEdit(ref,g,'rotation').changedRanks,2);
 assert.equal(describeRankEdit(ref,g,'transposition').changedRanks,2);
});
test('missing pair is null, shared identity is retained',()=>{
 const row=(operator,id,d,status='qualified')=>({operator,id,status,sharedIdentity:id==='same',edit:{changedRanks:2},mapping:{byWidth:{32:{meanNormalizedDistance:d},33:{meanNormalizedDistance:d}}},qualityDeltaByWidth:Object.fromEntries([32,33].map(w=>[w,{coherent:0,recallDistinctiveness:0,semanticDistinctiveness:0}]))});
 const s=sparseRankSummary([{seed:1,attempts:[row('rotation','same',.2),row('transposition','same',.2)]},{seed:2,attempts:[row('rotation','r',.2),row('transposition','t',.1,'rejected')]}]);
 assert.equal(s.contrasts[32].distance.eligible,1);assert.equal(s.contrasts[32].distance.unchanged,1);assert.equal(s.contrasts[32].pairs[1].distanceDelta,null);assert.equal(s.byOperator.transposition.rejected,1);
});
