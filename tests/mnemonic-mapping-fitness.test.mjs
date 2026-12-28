import test from 'node:test';
import assert from 'node:assert/strict';
import {mappingObservations,mappingFitness} from '../experiments/mnemonic/mapping-fitness.mjs';
import {ARMS,ALL_GOALS,STABILITY_ARM,selectFront,runMatchedArm} from '../experiments/mnemonic/matched-fitness-search.mjs';
const fixtures=['00'.repeat(32),'01'.repeat(33)];
test('score uses the worse width and not the pooled mean',()=>{
 const m=mappingObservations(fixtures,['A cat.','A dog.'],['A cat.','B fox.']);
 assert.deepEqual(mappingFitness(m),{byWidth:{32:1,33:0},worstWidth:0});
 assert.equal(mappingFitness(mappingObservations(fixtures,['A cat.','A dog.'],['A cat.','A dog.'])).worstWidth,1);
 assert.throws(()=>mappingObservations([fixtures[0],fixtures[0]],['A cat.','A cat.'],['A cat.','A cat.']));
 assert.throws(()=>mappingObservations(fixtures,['A cat.'],['A cat.']));
});
test('fourth objective changes Pareto dominance, not legacy objective list',()=>{
 assert.equal(ARMS.length,4);assert.deepEqual(STABILITY_ARM.goals,[...ALL_GOALS,'mappingStability']);
 const row=(id,q,s)=>({id,genome:id,status:'qualified',selection:{coherent:q,recallDistinctiveness:q,semanticDistinctiveness:q,mappingStability:s}});
 const base=row('base',.5,1),novel=row('new',.6,.2);
 assert.deepEqual(selectFront([base,novel],ALL_GOALS).map(x=>x.id),['new']);
 assert.deepEqual(selectFront([base,novel],STABILITY_ARM.goals).map(x=>x.id),['base','new']);
 const run=runMatchedArm({arm:STABILITY_ARM,seed:1,generations:1,baseline:base,random:()=>()=>0,propose:()=>novel.genome,evaluate:()=>novel,retainIncumbent:true});
 assert.deepEqual(run.finalists.map(x=>x.id),['base','new']);assert.equal(run.attempts[1].status,'duplicate');
});
