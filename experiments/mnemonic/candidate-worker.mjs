// Trusted worker entrypoint. Genome programs remain data interpreted by BFL.
import { parentPort } from 'node:worker_threads';
import { evaluateGenome } from './candidate-evaluation.mjs';
if(!parentPort)throw Error('Candidate worker requires parent port');
let currentBatch=0,currentContext=null;
parentPort.on('message',({id,genome,context,batch})=>{
 if(context!==undefined){currentBatch=batch;currentContext=context;}
 if(batch!==currentBatch||!currentContext)throw Error('Worker missing batch context');
 const result=evaluateGenome(genome,currentContext);
 parentPort.postMessage({id,result});
});
