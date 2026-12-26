import test from 'node:test';
import assert from 'node:assert/strict';
import { createEvolutionSession,restoreEvolutionSession } from '../experiments/mnemonic/evolve-functional.mjs';
import { createCandidatePool } from '../experiments/mnemonic/candidate-pool.mjs';
import { evaluateGenome } from '../experiments/mnemonic/candidate-evaluation.mjs';
import { trainDefaultQuality } from '../experiments/mnemonic/quality-fitness.mjs';

test('worker completion order and worker count do not change evolution',async()=>{
 const qualityTraining=trainDefaultQuality(),options={mode:'absurd',seed:345,population:3,samples:0,objectives:['cool','absurd'],qualityTraining};
 const serial=createEvolutionSession(options),state=serial.snapshot();
 const parallel=restoreEvolutionSession(state,{qualityTraining}),reordered=restoreEvolutionSession(state,{qualityTraining});
 const pool=createCandidatePool({workers:2});
 try{
  for(let i=0;i<2;i++){
   assert.ok(serial.step());
   assert.ok(await parallel.stepParallel(pool.evaluate));
   assert.ok(await reordered.stepParallel(async(genomes,context)=>{
    // Deliberately evaluate in reverse order but return in proposal order.
    return genomes.slice().reverse().map(g=>evaluateGenome(g,context)).reverse();
   }));
   assert.deepEqual(parallel.snapshot(),serial.snapshot());
   assert.deepEqual(reordered.snapshot(),serial.snapshot());
  }
  assert.deepEqual(parallel.finish(),serial.finish());
 }finally{await pool.close();}
});
test('failed batch cannot produce a checkpoint or select partial results',async()=>{
 const qualityTraining=trainDefaultQuality(),s=createEvolutionSession({mode:'absurd',population:3,samples:0,seed:345,qualityTraining});
 const committed=s.snapshot();
 await assert.rejects(s.stepParallel(async()=>{throw Error('infrastructure failure');}),/infrastructure failure/);
 assert.throws(()=>s.snapshot(),/Session failed/);
 assert.throws(()=>s.finish(),/Session failed/);
 assert.doesNotThrow(()=>restoreEvolutionSession(committed,{qualityTraining}));
});
test('worker pool closes and rejects subsequent jobs',async()=>{
 const pool=createCandidatePool({workers:1});
 await pool.close();
 await assert.rejects(pool.evaluate([],{}),/worker batch/);
});
