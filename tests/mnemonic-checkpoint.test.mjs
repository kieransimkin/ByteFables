import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync,readFileSync,rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createEvolutionSession,restoreEvolutionSession } from '../experiments/mnemonic/evolve-functional.mjs';
import { checkpointEnvelope,parseCheckpoint,saveCheckpoint,loadCheckpoint } from '../experiments/mnemonic/evolution-checkpoint.mjs';
import { trainDefaultQuality } from '../experiments/mnemonic/quality-fitness.mjs';
test('resuming preserves PRNG state, ancestry, archive and exact evolutionary results',()=>{
 const qualityTraining=trainDefaultQuality(),options={mode:'mixed',seed:118,population:3,samples:0,objectives:['cool','coherent'],qualityTraining};
 const uninterrupted=createEvolutionSession(options);uninterrupted.step();
 const state=uninterrupted.snapshot();
 assert.equal(state.generation,1);assert.ok(new Set(state.niches.map(x=>x.family)).size>=4);
 const resumed=restoreEvolutionSession(JSON.parse(JSON.stringify(state)),{qualityTraining});
 assert.deepEqual(resumed.snapshot(),state);
 uninterrupted.step();resumed.step();
 assert.deepEqual(resumed.snapshot(),uninterrupted.snapshot());
 assert.deepEqual(resumed.finish(),uninterrupted.finish());
});
test('checkpoint envelope detects damage and code changes; local write is reloadable',()=>{
 const state={schema:'fixture',generation:1};
 const e=checkpointEnvelope(state,'engine-a');
 assert.deepEqual(parseCheckpoint(JSON.stringify(e),'engine-a'),state);
 assert.throws(()=>parseCheckpoint(JSON.stringify(e),'engine-b'),/version/);
 e.state.generation=2;assert.throws(()=>parseCheckpoint(JSON.stringify(e),'engine-a'),/checksum/);
 const dir=mkdtempSync(join(tmpdir(),'bytefables-checkpoint-')),path=join(dir,'run.json');
 try{
  saveCheckpoint(path,state);assert.deepEqual(loadCheckpoint(path),state);
  saveCheckpoint(path,{...state,generation:3});assert.equal(loadCheckpoint(path).generation,3);
  assert.ok(readFileSync(path,'utf8').endsWith('\n'));
 }finally{rmSync(dir,{recursive:true,force:true});}
});
test('resume rejects changed genomes or changed learned fitness model',()=>{
 const training=trainDefaultQuality(),s=createEvolutionSession({mode:'absurd',population:2,samples:0,qualityTraining:training}).snapshot();
 const changed=JSON.parse(JSON.stringify(s));
 changed.population[0].genome.program.functions.length=0;
 assert.throws(()=>restoreEvolutionSession(changed,{qualityTraining:training}),/checkpoint candidate/i);
 const different=JSON.parse(JSON.stringify(training));different.model.weights.cool[0]+=1;
 assert.throws(()=>restoreEvolutionSession(s,{qualityTraining:different}),/model mismatch/i);
});
