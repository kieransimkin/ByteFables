import test from 'node:test';
import assert from 'node:assert/strict';
import { trainContextual,predictCompatibility,scoreCompatibilityStory,validateContextualModel } from '../experiments/mnemonic/contextual-reward.mjs';
import { createEvolutionSession,restoreEvolutionSession } from '../experiments/mnemonic/evolve-functional.mjs';
import { trainDefaultQuality } from '../experiments/mnemonic/quality-fitness.mjs';
import { createCandidatePool } from '../experiments/mnemonic/candidate-pool.mjs';
const basis=i=>Array.from({length:64},(_,j)=>j===i?127:0);
function fixtures(){
 const vectors={schema:'BFL-contextual-vectors/0',dimension:64,scale:127,provenance:{source:'controlled fixture'},roles:{
 actors:['clerks'],verbs:['filed','weighed','indexed','measured'],targets:['papers','stones'],modifiers:['careful']},
 vectors:{nouns:{clerks:basis(0),papers:basis(1),stones:basis(2)},verbs:{filed:basis(3),indexed:basis(3),weighed:basis(4),measured:basis(4)}}};
 const pair=(verb,lemma,split,choice,block)=>({verb,lemma,split,left:'Clerks '+verb+' papers.',right:'Clerks '+verb+' stones.',choice,kind:'reciprocal',block});
 const data={schema:'BFL-contextual-contrasts/0',provenance:{source:'controlled fixture'},rows:[
  pair('filed','file','train','left','a'),pair('weighed','weigh','train','right','a'),
  pair('indexed','index','holdout','left','b'),pair('measured','measure','holdout','right','b')]};
 return {vectors,data};
}
test('context interaction can learn reciprocal target preferences on held-out verb spellings',()=>{
 const {data,vectors}=fixtures(),a=trainContextual(data,vectors),b=trainContextual(data,vectors);
 assert.deepEqual(a,b);
 assert.equal(a.evaluation['target-only'].holdout.reciprocal.blockAccuracy,0);
 assert.equal(a.evaluation['actor-verb-target'].holdout.reciprocal.blockAccuracy,1);
 assert.equal(a.parameterCounts['actor-verb-target'],1600);
 const m=JSON.parse(JSON.stringify(a.model));
 assert.ok(predictCompatibility(m,'Clerks indexed papers.').score>predictCompatibility(m,'Clerks indexed stones.').score);
 assert.ok(predictCompatibility(m,'Clerks measured stones.').score>predictCompatibility(m,'Clerks measured papers.').score);
 assert.deepEqual(predictCompatibility(m,'Careful clerks measured stones.'),predictCompatibility(m,'Clerks measured stones.'));
 assert.deepEqual(predictCompatibility(m,'Clerks measured careful stones.'),predictCompatibility(m,'Clerks measured stones.'));
 assert.deepEqual(predictCompatibility(m,'Curious.'),{score:null,covered:false});
 const score=scoreCompatibilityStory(m,'Clerks filed papers. Unknown.');
 assert.equal(score.contextCoverage,.5);assert.equal(score.compatibility,score.coveredMean/2);
 vectors.vectors.nouns.papers[1]=0;assert.equal(a.model.features.vectors.nouns.papers[1],127);
 const bad=JSON.parse(JSON.stringify(m));bad.weights.pop();assert.throws(()=>validateContextualModel(bad),/weights/);
});
test('data validation rejects lemma leakage, invalid reciprocal blocks and duplicates',()=>{
 const f=fixtures();f.data.rows[2].lemma='file';assert.throws(()=>trainContextual(f.data,f.vectors),/Lemma leakage/);
 const g=fixtures();g.data.rows[3].choice='left';assert.throws(()=>trainContextual(g.data,g.vectors),/Invalid reciprocal swap/);
 const h=fixtures();h.data.rows.push({...h.data.rows[0]});assert.throws(()=>trainContextual(h.data,h.vectors),/Duplicate/);
});
test('contextual objective is explicit and its frozen weights bind checkpoint and workers',async()=>{
 assert.throws(()=>createEvolutionSession({objectives:['compatibility']}),/requires --contextual-model/);
 const {data,vectors}=fixtures(),qualityTraining=trainDefaultQuality();
 qualityTraining.model.contextual=trainContextual(data,vectors).model;
 const options={mode:'diligent',population:2,samples:0,objectives:['coherent','compatibility'],qualityTraining};
 const a=createEvolutionSession(options),state=a.snapshot(),b=restoreEvolutionSession(state,{qualityTraining});
 const changed=JSON.parse(JSON.stringify(qualityTraining));changed.model.contextual.weights[0]+=.01;
 assert.throws(()=>restoreEvolutionSession(state,{qualityTraining:changed}),/model mismatch/);
 const pool=createCandidatePool({workers:2});
 try{
  assert.ok(a.step());assert.ok(await b.stepParallel(pool.evaluate));assert.deepEqual(a.snapshot(),b.snapshot());
  const result=a.finish();assert.ok(result.finalists.length);
  for(const f of result.finalists){
   assert.ok(f.heldOutQuality.contextual.contextCoverage>=0&&f.heldOutQuality.contextual.contextCoverage<=1);
   assert.ok(f.heldOutQuality.objectiveValues.compatibility>=0&&f.heldOutQuality.objectiveValues.compatibility<=1);
  }
 }finally{await pool.close();}
});
