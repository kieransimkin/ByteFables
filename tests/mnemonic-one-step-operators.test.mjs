import test from 'node:test';
import assert from 'node:assert/strict';
import {describeOneStep,oneStepSummary} from '../experiments/mnemonic/one-step-operators.mjs';
const ref={program:{test:1},resources:{sentences:[{graph:{nodes:{a:{edges:[{words:['a','b','c']},{words:['d','e']}]}}}}]}};
function change(words){const g=structuredClone(ref);g.resources.sentences[0].graph.nodes.a.edges[0].words=words;return g;}
test('one edge, cyclic rotation or order-preserving deletion only',()=>{
 assert.deepEqual(describeOneStep(ref,change(['b','c','a']),'rotation'),{sentence:0,node:'a',index:0,wordsBefore:3,wordsAfter:3,offset:1});
 assert.deepEqual(describeOneStep(ref,change(['a','c']),'local-semantic'),{sentence:0,node:'a',index:0,wordsBefore:3,wordsAfter:2,removed:'b',removedIndex:1});
 assert.equal(describeOneStep(ref,ref,'rotation'),null);
 assert.throws(()=>describeOneStep(ref,change(['c','b','a']),'rotation'));
 assert.throws(()=>describeOneStep(ref,change(['c','a']),'local-random'));
 const g=change(['b','c','a']);g.program.test=2;assert.throws(()=>describeOneStep(ref,g,'rotation'));
});
const row=(operator,id,d,status='qualified')=>({operator,id,status,sharedIdentity:operator==='local-semantic',mapping:{byWidth:{32:{meanNormalizedDistance:d},33:{meanNormalizedDistance:d}}},qualityDeltaByWidth:Object.fromEntries([32,33].map(w=>[w,{coherent:0,recallDistinctiveness:0,semanticDistinctiveness:0}]))});
test('same identities retain matched opportunities; rejected pairs are not zero',()=>{
 const runs=[{seed:1,attempts:[row('rotation','r',.2),row('local-random','p',.8),row('local-semantic','p',.8)]},{seed:2,attempts:[row('rotation','r2',.2),row('local-random','p2',.8,'rejected'),row('local-semantic','s2',.5)]}];
 const s=oneStepSummary(runs);
 assert.equal(s.byOperator['local-semantic'].qualified,2);
 assert.equal(s.byOperator['local-random'].rejected,1);
 const p=s.contrasts['local-semantic-minus-local-random'][32];assert.equal(p.distance.eligible,1);assert.equal(p.distance.unchanged,1);assert.equal(p.pairs[0].sameId,true);assert.equal(p.pairs[1].distanceDelta,null);
 assert.equal(s.contrasts['local-random-minus-rotation'][32].distance.missing,1);
});
