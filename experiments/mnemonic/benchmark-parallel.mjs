// Research benchmark: compare the exact same initial session, on this host.
// Elapsed time excludes founder creation, restore and final held-out scoring.
import assert from 'node:assert/strict';
import { availableParallelism } from 'node:os';
import { performance } from 'node:perf_hooks';
import { createEvolutionSession,restoreEvolutionSession } from './evolve-functional.mjs';
import { createCandidatePool } from './candidate-pool.mjs';
import { trainDefaultQuality } from './quality-fitness.mjs';
const workers=Number(process.argv[2]??Math.max(1,Math.min(4,availableParallelism()-1)));
const generations=Number(process.argv[3]??3),population=Number(process.argv[4]??8);
if(!Number.isSafeInteger(workers)||workers<1||workers>32||!Number.isSafeInteger(generations)||generations<1||generations>20||!Number.isSafeInteger(population)||population<2||population>32)throw Error('Invalid benchmark options');
const qualityTraining=trainDefaultQuality();
const options={mode:'all',seed:12345,population,samples:1,objectives:['cool','coherent'],qualityTraining};
const initial=createEvolutionSession(options).snapshot();
const serial=restoreEvolutionSession(initial,{qualityTraining}),parallel=restoreEvolutionSession(initial,{qualityTraining});
let start=performance.now();
for(let i=0;i<generations;i++)assert.ok(serial.step());
const serialMs=performance.now()-start;
start=performance.now();
const pool=createCandidatePool({workers});
let parallelMs;
try{
 for(let i=0;i<generations;i++)assert.ok(await parallel.stepParallel(pool.evaluate));
 parallelMs=performance.now()-start;
}finally{await pool.close();}
assert.deepEqual(parallel.snapshot(),serial.snapshot());
assert.deepEqual(parallel.finish(),serial.finish());
console.log(JSON.stringify({schema:'BFL-parallel-benchmark/0',node:process.version,availableParallelism:availableParallelism(),workers,generations,population,serialMs,parallelMs,speedup:serialMs/parallelMs,identicalCheckpointAndReport:true,progress:serial.progress(),
 warning:'Single host measurement includes worker startup; not a general performance guarantee.'},null,2));
