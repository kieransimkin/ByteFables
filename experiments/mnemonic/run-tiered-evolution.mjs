// Resumable two-tier research search. All payloads are syntheticFixtures.
import { readFileSync,existsSync } from 'node:fs';
import { resolve } from 'node:path';
import { availableParallelism } from 'node:os';
import { setImmediate as yieldTurn } from 'node:timers/promises';
import { openTierScorer } from './tiered-scorer.mjs';
import { createCandidatePool } from './candidate-pool.mjs';
import { createEvolutionSession } from './evolve-functional.mjs';
import { syntheticFixtures } from './functional-genome.mjs';
import { canonicalJSON } from './functional-ir.mjs';
import { engineFingerprint,loadCheckpoint,saveCheckpoint,atomicWriteJSON } from './evolution-checkpoint.mjs';

const usage='node experiments/mnemonic/run-tiered-evolution.mjs --checkpoint run.json --ensemble-model ensemble.json --minilm-onnx model.onnx --minilm-tokenizer tokenizer.json --corpus-packs valency-packs.json --lexical-evidence lexical-evidence.json [--masked-model masked.json --masked-onnx model.onnx --masked-tokenizer tokenizer.json] [--generations 1000] [--mode absurd] [--population 12] [--samples 1] [--tier-every 5] [--tier-limit 24] [--objectives absurd,coherent,familiarity,phonetic] [--workers 4] [--threads 2] [--python python] [--timeout-ms 180000] [--contextual-model context.json] [--seed 12345] [--construction-search] [--proposal-factor 4] [--report report.json] [--resume]';
const values=new Set(['checkpoint','ensemble-model','minilm-onnx','minilm-tokenizer','corpus-packs','lexical-evidence','masked-model','masked-onnx','masked-tokenizer','generations','mode','population','samples','tier-every','tier-limit','objectives','workers','threads','python','timeout-ms','contextual-model','seed','proposal-factor','report']),opts={};
for(let i=2;i<process.argv.length;i++){
 const token=process.argv[i];
 if(token==='--help'){console.log(usage);process.exit(0);}
 if(!token.startsWith('--'))throw Error(usage);
 const k=token.slice(2);
 if(Object.hasOwn(opts,k))throw Error('Duplicate argument '+token);
 if(k==='resume'||k==='construction-search')opts[k]=true;
 else if(values.has(k)&&i+1<process.argv.length&&!process.argv[i+1].startsWith('--'))opts[k]=process.argv[++i];
 else throw Error('Unknown or incomplete option '+token);
}
for(const k of ['checkpoint','ensemble-model','minilm-onnx','minilm-tokenizer','corpus-packs','lexical-evidence'])if(!opts[k])throw Error('Missing --'+k+'\n'+usage);
const checkpoint=resolve(opts.checkpoint),reportPath=opts.report?resolve(opts.report):null;
const inputs=['ensemble-model','minilm-onnx','minilm-tokenizer','corpus-packs','lexical-evidence','masked-model','masked-onnx','masked-tokenizer','contextual-model'].filter(k=>opts[k]).map(k=>resolve(opts[k]));
if(inputs.includes(checkpoint)||reportPath&&(reportPath===checkpoint||inputs.includes(reportPath)))throw Error('Output path conflicts with input/checkpoint');
if(!opts.resume&&existsSync(checkpoint))throw Error('Checkpoint already exists; use --resume or a new filename');
const state=opts.resume?loadCheckpoint(checkpoint):null;
if(state&&!state.config?.tierPolicy)throw Error('Not a tiered evolution checkpoint');
const previous=state?.config??{};
const number=(k,fallback)=>{const n=Number(opts[k]??fallback);if(!Number.isSafeInteger(n))throw Error('Invalid --'+k);return n;};
const target=number('generations',1000),workers=number('workers',Math.max(1,Math.min(8,availableParallelism()-1)));
if(target<1||target>10000||workers<1||workers>32||state&&target<state.generation)throw Error('Invalid run budget');
const population=number('population',previous.population??12),samples=number('samples',previous.samples??1),seed=number('seed',previous.seed??12345);
const every=number('tier-every',previous.tierPolicy?.every??5),limit=number('tier-limit',previous.tierPolicy?.limit??Math.min(128,2*population));
const mode=opts.mode??previous.mode??'absurd',objectives=opts.objectives?opts.objectives.split(','):previous.objectives??['absurd','coherent','familiarity','phonetic'];
const read=p=>JSON.parse(readFileSync(p,'utf8')),pack=read(opts['corpus-packs']),evidence=read(opts['lexical-evidence']);
let scorer=null,pool=null,stopping=0;
const onInt=()=>{stopping=130;},onTerm=()=>{stopping=143;};
process.on('SIGINT',onInt);process.on('SIGTERM',onTerm);
try{
 scorer=await openTierScorer({ensemblePath:opts['ensemble-model'],onnxPath:opts['minilm-onnx'],tokenizerPath:opts['minilm-tokenizer'],
  maskedModelPath:opts['masked-model'],maskedOnnxPath:opts['masked-onnx'],maskedTokenizerPath:opts['masked-tokenizer'],
  pack,python:opts.python??'python',threads:number('threads',2),timeoutMs:number('timeout-ms',180000)});
 const model=JSON.parse(JSON.stringify(scorer.ensemble.surfaceModel));
 model.corpusPacks=pack;model.lexicalEvidence=evidence;
 if(opts['contextual-model'])model.contextual=read(opts['contextual-model']);
 const qualityTraining={model,datasetSha256:scorer.ensemble.provenance.labelsSha256??null,evaluation:{source:'frozen specialist surface component'}};
 const tierPolicy={every,limit,digest:scorer.digest,masked:scorer.masked};
 const config={seed,population,samples,mode,objectives,requireConstruction:true,languagePolicy:'valency',tierPolicy,constructionSearch:opts['construction-search']??previous.constructionSearch??false,proposalFactor:number('proposal-factor',previous.proposalFactor??2)};
 if(state&&canonicalJSON(state.config)!==canonicalJSON(config))throw Error('Resume requires matching tier configuration, model artifacts and runtime');
 const session=createEvolutionSession({...config,qualityTraining,...(state?{resume:state}:{})});
 const fingerprint=engineFingerprint(),save=()=>saveCheckpoint(checkpoint,session.snapshot(),fingerprint);
 save();
 if(workers>1)pool=createCandidatePool({workers});
 console.error(JSON.stringify({event:'tier-start',workers,tierPolicy,generation:session.progress().generation}));
 let exhausted=false;
 while(!stopping&&session.progress().generation<target){
  if(!await session.stepTiered(pool?.evaluate??null,scorer.evaluate)){exhausted=true;break;}
  // Commit only complete generations.
  save();
  const p=session.progress(),h=session.snapshot().history.at(-1);
  console.error(JSON.stringify({event:'tier-generation',...p,tier:h.tier??null,scorer:scorer.stats()}));
  await yieldTurn();
 }
 if(stopping){
  console.log(JSON.stringify({status:'paused',checkpoint,...session.progress()}));process.exitCode=stopping;
 }else{
  const result=session.finish(),survivors=result.tierSurvivors??[];
  const tierHeldOutScores=survivors.length?await scorer.evaluate(survivors.map(r=>({id:r.report.id,genome:r.genome})),syntheticFixtures(samples,seed^0x8f1d)):[];
  const output={...result,status:exhausted?'population-exhausted':'complete',tierHeldOutScores,tierProvenance:scorer.provenance,scorerStats:scorer.stats(),
   warning:'Construction-qualified public research; expensive scores are illustrative learned proxies. No production codec, human memory or security qualification.'};
  if(reportPath)atomicWriteJSON(reportPath,output);
  console.log(JSON.stringify({schema:'BFL-tiered-run-summary/0',status:output.status,generation:output.generation,attempts:output.attempts,
   tierRounds:output.history.filter(h=>h.tier).length,changedSurvivors:output.history.reduce((n,h)=>n+(h.tier?.changed??0),0),tierHeldOutScores,scorerStats:output.scorerStats}));
 }
}finally{
 if(pool)await pool.close();
 if(scorer)await scorer.close();
 process.off('SIGINT',onInt);process.off('SIGTERM',onTerm);
}
