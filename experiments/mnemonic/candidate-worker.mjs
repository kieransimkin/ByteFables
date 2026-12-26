// Trusted worker entrypoint. Genome programs remain data interpreted by BFL.
import { parentPort } from 'node:worker_threads';
import { evaluateGenome } from './candidate-evaluation.mjs';
if(!parentPort)throw Error('Candidate worker requires parent port');
parentPort.on('message',({id,genome,context})=>{
 const result=evaluateGenome(genome,context);
 parentPort.postMessage({id,result});
});
