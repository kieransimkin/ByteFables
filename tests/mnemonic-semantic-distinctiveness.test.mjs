import test from 'node:test';
import assert from 'node:assert/strict';
import {createSemanticDistinctivenessScorer,createSemanticDistinctivenessWorkspace} from '../experiments/mnemonic/semantic-distinctiveness.mjs';
import {OBJECTIVES,objectiveValue} from '../experiments/mnemonic/quality-model.mjs';
import {evolve} from '../experiments/mnemonic/evolve-functional.mjs';
const vec=i=>Array.from({length:64},(_,j)=>i===j?127:0);
const vectors={carlos:vec(0),repaired:vec(1),fixed:vec(1),painted:vec(2),clocks:vec(3),gates:vec(4),opened:vec(5)};
const evidence=(v=vectors)=>({schema:'BFL-semantic-embeddings/0',method:'wordnet-verbnet-idf-signed-random-indexing-v0',dimension:64,scale:127,provenance:{embeddedCount:Object.keys(v).length,vocabularyCount:7},vectors:v});
function genome(verbs){
 return {resources:{sentences:[{graph:{start:'s',nodes:{
 s:{accept:false,edges:[{words:['carlos'],to:'v'}]},
 v:{accept:false,edges:[{words:verbs,to:'o'},{words:['opened'],to:'g'}]},
 o:{accept:false,edges:[{words:['clocks'],to:'end'}]},
 g:{accept:false,edges:[{words:['gates'],to:'end'}]},
 end:{accept:true,edges:[]}
 }}}]}};
}
test('same-context substitutes only; unrelated but grammatical associations are not penalized',()=>{
 const a=createSemanticDistinctivenessScorer(genome(['repaired','fixed','painted']),evidence());
 assert.deepEqual([...a.alternatives(['carlos','repaired','clocks'],1)],['fixed','painted']);
 const x=a.score('Carlos repaired clocks.');
 assert.equal(x.semanticDistinctiveness,2/3);
 assert.equal(x.highSimilarityFraction,1/3);
 assert.equal(x.fixedSlotFraction,2/3);
 assert.equal(x.completeSlotCoverage,1);
 const b=createSemanticDistinctivenessScorer(genome(['repaired','painted']),evidence());
 assert.equal(b.score('Carlos repaired clocks.').semanticDistinctiveness,1);
 assert.equal(a.score('Carlos opened clocks.').unparsedFraction,1);
 assert.equal(a.score('Carlos opened clocks.').semanticDistinctiveness,0);
});
test('uncovered alternatives and tokens cannot earn unqualified credit',()=>{
 const {fixed,carlos,...partial}=vectors;
 const x=createSemanticDistinctivenessScorer(genome(['repaired','fixed','painted']),evidence(partial)).score('Carlos repaired clocks.');
 assert.equal(x.semanticTokenCoverage,2/3);
 assert.equal(x.alternativeCoverage,.5);
 assert.equal(x.completeSlotCoverage,1/3);
 assert.equal(x.semanticDistinctiveness,.5);
 assert.throws(()=>createSemanticDistinctivenessScorer(genome(['repaired']),null),/Invalid semantic embedding/);
});
test('opt-in objective is registered and requires evidence before evolution',()=>{
 assert.ok(OBJECTIVES.includes('semanticDistinctiveness'));
 assert.equal(objectiveValue({semanticDistinctiveness:.42},'semanticDistinctiveness'),.42);
 assert.throws(()=>evolve({objectives:['semanticDistinctiveness'],generations:1}),/Semantic distinctiveness requires/);
});

test('workspace exactly matches isolated scorers and reuses unchanged contexts',()=>{
 const e=evidence(),w=createSemanticDistinctivenessWorkspace(e);
 const texts=['Carlos repaired clocks.','Carlos fixed clocks.','Carlos opened gates.','Carlos opened clocks.','Carlos painted clocks.'];
 for(const verbs of [['repaired','fixed','painted'],['repaired','painted'],['painted','repaired','fixed'],['repaired','fixed','painted']]){
  const g=genome(verbs),a=createSemanticDistinctivenessScorer(g,e),b=w.scorer(g);
  for(const text of texts)assert.deepEqual(b.score(text),a.score(text));
  const words=['carlos','repaired','clocks'],out=b.alternatives(words,1);
  assert.deepEqual([...out],[...a.alternatives(words,1)]);
  out.clear();assert.deepEqual([...b.alternatives(words,1)],[...a.alternatives(words,1)]);
 }
 assert.ok(w.stats().hits>0);assert.ok(w.stats().misses>0);
 assert.ok(w.stats().contexts<=256&&w.stats().wordReferences<=262144);
});
test('workspace snapshots evidence and isolates evidence versions',()=>{
 const e=structuredClone(evidence()),g=genome(['repaired','fixed','painted']);
 const w=createSemanticDistinctivenessWorkspace(e),before=w.scorer(g).score('Carlos repaired clocks.');
 e.vectors.fixed=vec(6);
 assert.deepEqual(w.scorer(g).score('Carlos repaired clocks.'),before);
 const other=createSemanticDistinctivenessWorkspace(e);
 assert.notDeepEqual(other.scorer(g).score('Carlos repaired clocks.'),before);
 assert.deepEqual(other.scorer(g).score('Carlos repaired clocks.'),createSemanticDistinctivenessScorer(g,e).score('Carlos repaired clocks.'));
});
test('workspace eviction preserves exact results across more than 256 vocabulary contexts',()=>{
 const e=evidence(),w=createSemanticDistinctivenessWorkspace(e);
 // Distinct unknown labels force distinct contexts; known-token coverage remains exact.
 for(let i=0;i<270;i++){
  const unknown='unknown'+String.fromCharCode(97+Math.floor(i/26),97+i%26),g=genome(['repaired','fixed',unknown]);
  const b=w.scorer(g),a=createSemanticDistinctivenessScorer(g,e);
  assert.deepEqual(b.score('Carlos repaired clocks.'),a.score('Carlos repaired clocks.'));
 }
 assert.ok(w.stats().contexts<=256&&w.stats().wordReferences<=262144);
 const g=genome(['repaired','fixed','unknownaa']);
 assert.deepEqual(w.scorer(g).score('Carlos repaired clocks.'),createSemanticDistinctivenessScorer(g,e).score('Carlos repaired clocks.'));
});
