// Explicit local long-running research command. The interpreter has no I/O;
// this host CLI persists only public synthetic candidate genomes and reports.
import { readFileSync,existsSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { setImmediate as yieldTurn } from 'node:timers/promises';
import { availableParallelism } from 'node:os';
import { createCandidatePool } from './candidate-pool.mjs';
import { createEvolutionSession,restoreEvolutionSession } from './evolve-functional.mjs';
import { trainQuality } from './quality-model.mjs';
import { trainPreferences } from './quality-preferences.mjs';
import { trainDefaultQuality } from './quality-fitness.mjs';
import { engineFingerprint,loadCheckpoint,saveCheckpoint,atomicWriteJSON } from './evolution-checkpoint.mjs';
const usage='node experiments/mnemonic/run-evolution.mjs --checkpoint run.json --generations 1000 [--resume] [--population 24] [--seed 12345] [--samples 2] [--mode all] [--objectives cool,coherent] [--every 5] [--workers 4] [--labels labels.json] [--preferences votes.json] [--semantic-embeddings embeddings.json] [--contextual-model context.json] [--lexical-evidence evidence.json] [--corpus-packs packs.json] [--report result.json] [--require-construction] [--construction-search] [--proposal-factor 4] [--language-policy reference|valency|open]';
const opts={},values=new Set(['checkpoint','generations','population','seed','samples','mode','objectives','every','workers','labels','preferences','semantic-embeddings','contextual-model','lexical-evidence','corpus-packs','report','language-policy','proposal-factor']),bools=new Set(['resume','require-construction','construction-search']);
for(let i=2;i<process.argv.length;i++){
 const token=process.argv[i];if(token==='--help'){console.log(usage);process.exit(0);}
 if(!token.startsWith('--'))throw Error(usage);
 const k=token.slice(2);
 if(Object.hasOwn(opts,k))throw Error('Duplicate argument --'+k);
 if(bools.has(k))opts[k]=true;
 else if(values.has(k)&&i+1<process.argv.length&&!process.argv[i+1].startsWith('--'))opts[k]=process.argv[++i];
 else throw Error('Unknown or incomplete option '+token);
}
if(!opts.checkpoint)throw Error(usage);
if(opts.report&&opts.report===opts.checkpoint)throw Error('Report cannot overwrite the checkpoint');
const target=Number(opts.generations??1000),every=Number(opts.every??5);
if(!Number.isSafeInteger(target)||target<1||target>10000||!Number.isSafeInteger(every)||every<1||every>1000)throw Error('Invalid generation/checkpoint interval');
const workers=Number(opts.workers??Math.max(1,Math.min(8,availableParallelism()-1)));
if(!Number.isSafeInteger(workers)||workers<1||workers>32)throw Error('Invalid worker count');
let training;
if(opts.labels||opts.preferences||opts['semantic-embeddings']){
 const raw=readFileSync(opts.labels??new URL('./quality-labels-v0.json',import.meta.url),'utf8'),labels=JSON.parse(raw),digest=createHash('sha256').update(raw);
 let semantic=null;
 if(opts['semantic-embeddings']){
  const raw=readFileSync(opts['semantic-embeddings'],'utf8');semantic=JSON.parse(raw);digest.update('\0semantic\0').update(raw);
 }
 if(opts.preferences){
  const pairs=readFileSync(opts.preferences,'utf8');training=trainPreferences(labels,JSON.parse(pairs),{semantic});digest.update('\0').update(pairs);
 }else training=trainQuality(labels,{semantic});
 training.datasetSha256=digest.digest('hex');
}else training=trainDefaultQuality();
// Bind optional external evidence and the exact pack manifest in modelDigest.
// They do not participate in ordinal/pairwise training or decoder execution.
if(opts['lexical-evidence'])training.model.lexicalEvidence=JSON.parse(readFileSync(opts['lexical-evidence'],'utf8'));
if(opts['corpus-packs'])training.model.corpusPacks=JSON.parse(readFileSync(opts['corpus-packs'],'utf8'));
if(opts['contextual-model'])training.model.contextual=JSON.parse(readFileSync(opts['contextual-model'],'utf8'));
const fingerprint=engineFingerprint();
let session;
if(opts.resume){
 const state=loadCheckpoint(opts.checkpoint);
 const flags=['population','seed','samples','mode','objectives','require-construction','language-policy','construction-search','proposal-factor'];
 for(const k of flags)if(Object.hasOwn(opts,k)){
  const key=k==='require-construction'?'requireConstruction':k==='language-policy'?'languagePolicy':k==='construction-search'?'constructionSearch':k==='proposal-factor'?'proposalFactor':k;
  const value=['population','seed','samples','proposal-factor'].includes(k)?Number(opts[k]):k==='objectives'?opts[k].split(','):opts[k];
  if(JSON.stringify(value)!==JSON.stringify(state.config[key]))throw Error('Resume requires matching --'+k);
 }
 session=restoreEvolutionSession(state,{qualityTraining:training});
}else{
 if(existsSync(opts.checkpoint))throw Error('Checkpoint already exists; use --resume or a new filename');
 session=createEvolutionSession({seed:Number(opts.seed??12345),population:Number(opts.population??24),samples:Number(opts.samples??2),mode:opts.mode??'all',objectives:(opts.objectives??'cool,coherent').split(','),requireConstruction:!!opts['require-construction'],languagePolicy:opts['language-policy']??'reference',constructionSearch:!!opts['construction-search'],proposalFactor:Number(opts['proposal-factor']??2),qualityTraining:training});
}
if(session.progress().generation>target)throw Error('Requested total generations precede the checkpoint');
let stopping=0;
process.on('SIGINT',()=>{stopping=130;});
process.on('SIGTERM',()=>{stopping=143;});
const save=()=>saveCheckpoint(opts.checkpoint,session.snapshot(),fingerprint);
save();
const pool=workers>1?createCandidatePool({workers}):null;
console.error(JSON.stringify({event:'workers',workers}));
let exhausted=false;
try{
while(!stopping&&session.progress().generation<target){
 if(!(pool?await session.stepParallel(pool.evaluate):session.step())){exhausted=true;break;}
 const p=session.progress();
 if(p.generation%every===0){save();console.error(JSON.stringify({event:'checkpoint',...p}));}
 // Let Node deliver signals at a generation boundary. A hard kill may lose
 // work since the last periodic save, but not the previous atomic checkpoint.
 await yieldTurn();
}
}finally{if(pool)await pool.close();}
save();
if(stopping){
 console.log(JSON.stringify({status:'paused',checkpoint:opts.checkpoint,...session.progress()},null,2));process.exitCode=stopping;
}else{
 const result=session.finish();
 const output={...result,status:exhausted?'population-exhausted':'complete'};
 if(opts.report)atomicWriteJSON(opts.report,output);
 console.log(JSON.stringify(output,null,2));
}
