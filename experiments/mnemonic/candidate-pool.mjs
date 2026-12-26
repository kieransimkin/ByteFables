// Persistent bounded worker pool. Completion order never controls evolution.
// A worker crash/timeout aborts the batch, not an algorithm's mathematical
// validity. Worker threads provide concurrency, not an untrusted-code sandbox.
import { Worker } from 'node:worker_threads';
export function createCandidatePool({workers=2,timeoutMs=120000}={}){
 if(!Number.isSafeInteger(workers)||workers<1||workers>32||!Number.isSafeInteger(timeoutMs)||timeoutMs<100||timeoutMs>3600000)throw Error('Invalid worker pool options');
 let closed=false,active=false,nextId=0,batchId=0;
 const slots=[];
 function fail(slot,error){
  slot.failure??=error;
  if(slot.pending){
   const p=slot.pending;slot.pending=null;clearTimeout(p.timer);p.reject(slot.failure);
  }
 }
 for(let i=0;i<workers;i++){
  const worker=new Worker(new URL('./candidate-worker.mjs',import.meta.url),{execArgv:[],resourceLimits:{maxOldGenerationSizeMb:256,maxYoungGenerationSizeMb:32,stackSizeMb:8}});
  const slot={worker,pending:null,failure:null};slots.push(slot);
  worker.on('error',err=>fail(slot,err));
  worker.on('exit',code=>{if(!closed)fail(slot,Error('Candidate worker exited: '+code));});
  worker.on('message',message=>{
   const p=slot.pending;
   if(!p||message?.id!==p.id){fail(slot,Error('Unexpected candidate worker response'));return;}
   slot.pending=null;clearTimeout(p.timer);p.resolve(message.result);
  });
 }
 function run(slot,genome,context,batch){
  if(slot.failure)return Promise.reject(slot.failure);
  if(slot.pending)return Promise.reject(Error('Worker already busy'));
  return new Promise((resolve,reject)=>{
   const id=++nextId;
   const timer=setTimeout(()=>{
    fail(slot,Error('Candidate worker evaluation timed out'));
    void slot.worker.terminate();
   },timeoutMs);
   slot.pending={id,resolve,reject,timer};
   try{slot.worker.postMessage({id,genome,context,batch});}catch(err){fail(slot,err);}
  });
 }
 async function close(){
  if(closed)return;
  closed=true;
  for(const s of slots)fail(s,Error('Candidate pool closed'));
  await Promise.allSettled(slots.map(s=>s.worker.terminate()));
 }
 async function evaluate(genomes,context){
  if(closed||active||!Array.isArray(genomes)||genomes.length>128)throw Error('Invalid or overlapping worker batch');
  active=true;let cursor=0;const batch=++batchId;
  const results=new Array(genomes.length);
  try{
   await Promise.all(slots.map(async slot=>{
    let first=true;
    while(!closed){
     const i=cursor++;if(i>=genomes.length)return;
     results[i]=await run(slot,genomes[i],first?context:undefined,batch);first=false;
    }
   }));
   if(closed)throw Error('Candidate pool closed during evaluation');
   return results;
  }catch(err){
   // Abort outstanding workers and prevent any partial-generation commit.
   await close();throw err;
  }finally{active=false;}
 }
 return Object.freeze({evaluate,close,workers});
}
