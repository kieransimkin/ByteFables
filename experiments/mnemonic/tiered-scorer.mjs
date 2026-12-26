// Trusted host-only transformer scoring. Explicitly separate from BFL.
// No external network, shell, arbitrary user text or secret entropy.
import { spawn } from 'node:child_process';
import { createInterface } from 'node:readline';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { compileGenome } from './functional-genome.mjs';
import { CRITERIA,scoreStory } from './quality-model.mjs';
import { surfaceLogits } from './export-surface-oof.mjs';

const hash=x=>createHash('sha256').update(x).digest('hex');
const sigmoid=x=>1/(1+Math.exp(-Math.max(-40,Math.min(40,x))));
const round=x=>Math.round(Math.max(0,Math.min(1,x))*1e8)/1e8;
const finite=x=>typeof x==='number'&&Number.isFinite(x);
const BATCH=256,MAX_UNIQUE=40000;
export function validateEnsemble(model){
 if(model?.schema!=='BFL-specialist-ensemble/0'||!model.provenance||!model.surfaceModel||!model.heads)throw Error('Invalid specialist ensemble');
 const s=model.surfaceModel;
 if(s.schema!=='BFL-quality-model/0'||JSON.stringify(s.criteria)!==JSON.stringify(CRITERIA)||!Array.isArray(s.keys)||!s.keys.length||new Set(s.keys).size!==s.keys.length)throw Error('Invalid ensemble surface model');
 for(const k of CRITERIA){
  const h=model.heads[k],w=s.weights?.[k];
  if(!h||!finite(h.minilmWeight)||h.minilmWeight<0||h.minilmWeight>1||h.surfaceWeight!==1-h.minilmWeight||!Array.isArray(h.minilm?.weights)||h.minilm.weights.length!==384||h.minilm.weights.some(x=>!finite(x))||!finite(h.minilm.bias)||!Array.isArray(w)||w.length!==s.keys.length||w.some(x=>!finite(x)))throw Error('Invalid ensemble head '+k);
 }
 return model;
}
export function valencyRoles(pack){
 if(pack?.schema!=='BFL-corpus-packs/1')throw Error('Tier scoring requires explicit valency pack');
 const r={actors:new Set(),verbs:new Set(),targets:new Set(),modifiers:new Set()};
 for(const p of pack.profiles){
  p.modifiers.forEach(w=>r.modifiers.add(w));
  for(const g of p.groups){
   g.actors.forEach(w=>r.actors.add(w));
   for(const a of g.actions){
    a.verbs.forEach(w=>r.verbs.add(w));a.objects.forEach(w=>r.targets.add(w));a.objectMods.forEach(w=>r.modifiers.add(w));
   }
  }
 }
 return r;
}
export function valencyTriple(text,r){
 if(!/^[A-Z][a-z]*(?: [a-z]+){2,4}\.$/.test(text))return null;
 const ws=text.slice(0,-1).toLowerCase().split(' '),analyses=[];
 for(const sm of [0,1])for(const om of [0,1]){
  if(ws.length!==3+sm+om)continue;
  if(!r.actors.has(ws[sm])||!r.verbs.has(ws[sm+1])||!r.targets.has(ws.at(-1))||sm&&!r.modifiers.has(ws[0])||om&&!r.modifiers.has(ws.at(-2)))continue;
  const s=[ws[sm],ws[sm+1],ws.at(-1)].join(' ');analyses.push(s[0].toUpperCase()+s.slice(1)+'.');
 }
 return analyses.length===1?analyses[0]:null;
}
// Trusted evaluator accepts only a batch of qualified genomes and the
// engine's own synthetic fixtures. No caller-provided prose enters the API.
export function createTierEvaluator({ensemble,pack,masked=false,scoreBatch}){
 validateEnsemble(ensemble);const roles=valencyRoles(pack);
 if(typeof scoreBatch!=='function')throw Error('Missing tier batch scorer');
 const stats={rounds:0,requests:0,sentences:0,triples:0};
 async function evaluate(rows,fixtures){
  if(!Array.isArray(rows)||!rows.length||rows.length>128)throw Error('Invalid tier shortlist');
  const inputs=fixtures.filter(x=>x.length===64||x.length===66);
  if(!inputs.length||inputs.length>22)throw Error('Invalid tier fixtures');
  const surface=ensemble.surfaceModel,stories=[],sentenceSet=new Set(),tripleSet=new Set(),triplesByText=new Map();
  for(const r of rows){
   const c=compileGenome(r.genome),ss=[];
   for(const x of inputs){
    const out=c.run('encode',[x]).value;
    if(out.tag!=='some'||c.run('decode',[out.value]).value.value!==x)throw Error('Qualified tier candidate failed synthetic roundtrip');
    const text=out.value,sentences=text.split('. ').map(s=>s.endsWith('.')?s:s+'.');
    const factor=scoreStory(surface,text).storyQualityFactor;
    for(const s of sentences){
     sentenceSet.add(s);
     if(masked&&!triplesByText.has(s)){
      const t=valencyTriple(s,roles);triplesByText.set(s,t);if(t)tripleSet.add(t);
     }
    }
    ss.push({sentences,factor});
   }
   stories.push({id:r.id,stories:ss});
  }
  const sentences=[...sentenceSet].sort(),triples=[...tripleSet].sort();
  if(sentences.length>MAX_UNIQUE||triples.length>MAX_UNIQUE)throw Error('Tier sentence budget exceeded; reduce shortlist or sample count');
  const mini=new Map(),mask=new Map();
  for(let i=0;i<Math.max(sentences.length,triples.length);i+=BATCH){
   const a=sentences.slice(i,i+BATCH),b=triples.slice(i,i+BATCH),result=await scoreBatch(a,b);
   if(!Array.isArray(result?.minilm)||result.minilm.length!==a.length||result.minilm.some(z=>!Array.isArray(z)||z.length!==CRITERIA.length||z.some(v=>!finite(v)))||!Array.isArray(result.masked)||result.masked.length!==b.length||result.masked.some(v=>!finite(v)||v<0||v>1))throw Error('Invalid transformer score batch');
   a.forEach((s,j)=>mini.set(s,result.minilm[j]));b.forEach((s,j)=>mask.set(s,result.masked[j]));stats.requests++;
  }
  const combined=new Map();
  for(const s of sentences){
   const logits=surfaceLogits(surface,s),z=mini.get(s);
   combined.set(s,CRITERIA.map((k,i)=>sigmoid(ensemble.heads[k].surfaceWeight*logits[k]+ensemble.heads[k].minilmWeight*z[i])));
  }
  const result=stories.map(row=>{
   const scores=Object.fromEntries(CRITERIA.map(k=>[k,0]));let maskedCompatibility=0,maskedCoverage=0;
   for(const {sentences:ss,factor} of row.stories){
    for(const s of ss){
     CRITERIA.forEach((k,i)=>scores[k]+=combined.get(s)[i]*factor/(ss.length*row.stories.length));
     if(masked){const t=triplesByText.get(s);if(t){maskedCompatibility+=mask.get(t)*factor/(ss.length*row.stories.length);maskedCoverage+=1/(ss.length*row.stories.length);}}
    }
   }
   return {id:row.id,scores:Object.fromEntries(CRITERIA.map(k=>[k,round(scores[k])])),...(masked?{maskedCompatibility:round(maskedCompatibility),maskedCoverage:round(maskedCoverage)}:{})};
  });
  stats.rounds++;stats.sentences+=sentences.length;stats.triples+=triples.length;return result;
 }
 return {evaluate,stats:()=>({...stats})};
}
export async function openTierScorer({ensemblePath,onnxPath,tokenizerPath,maskedModelPath=null,maskedOnnxPath=null,maskedTokenizerPath=null,pack,python='python',threads=2,timeoutMs=180000}){
 if(!Number.isInteger(threads)||threads<1||threads>16||!Number.isInteger(timeoutMs)||timeoutMs<1000||timeoutMs>3600000)throw Error('Invalid tier worker options');
 const files={ensemble:resolve(ensemblePath),onnx:resolve(onnxPath),tokenizer:resolve(tokenizerPath)};
 const optional=[maskedModelPath,maskedOnnxPath,maskedTokenizerPath],masked=optional.some(Boolean);
 if(masked&&!optional.every(Boolean))throw Error('All masked model paths are required');
 if(masked)Object.assign(files,{'masked-model':resolve(maskedModelPath),'masked-onnx':resolve(maskedOnnxPath),'masked-tokenizer':resolve(maskedTokenizerPath)});
 const ensemble=validateEnsemble(JSON.parse(readFileSync(files.ensemble,'utf8')));
 const digests=Object.fromEntries(Object.entries(files).map(([k,p])=>[k,hash(readFileSync(p))]));
 for(const name of ['tier_worker.py','pretrained_reward.py','masked_language_reward.py','benchmark_masked_rewards.py','benchmark_pretrained_rewards.py'])digests[name]=hash(readFileSync(new URL(name,import.meta.url)));
 const script=fileURLToPath(new URL('./tier_worker.py',import.meta.url));
 const child=spawn(python,['-u',script,...Object.entries(files).flatMap(([k,p])=>['--'+k,p]),'--threads',String(threads)],{
  stdio:['pipe','pipe','inherit'],windowsHide:true,env:{...process.env,OPENBLAS_NUM_THREADS:'1',OMP_NUM_THREADS:'1',TOKENIZERS_PARALLELISM:'false'}});
 const lines=createInterface({input:child.stdout,crlfDelay:Infinity});
 let pending=null,failure=null,closed=false,next=0;
 const exited=new Promise(resolve=>child.once('close',resolve));
 function fail(err){
  failure??=err;
  if(pending){const p=pending;pending=null;clearTimeout(p.timer);p.reject(failure);}
  if(!closed)child.kill();
 }
 child.on('error',fail);child.stdin.on('error',fail);child.stdout.on('error',fail);
 child.on('exit',code=>{if(!closed)fail(Error('Tier scorer exited: '+code));});
 lines.on('line',line=>{
  try{
   if(line.length>1024*1024||!pending)throw Error('Unexpected tier scorer output');
   const data=JSON.parse(line),p=pending;
   if(p.id===0?data.schema!=='BFL-tier-ready/0':data.schema!=='BFL-tier-response/0'||data.id!==p.id)throw Error('Unexpected tier response identity');
   pending=null;clearTimeout(p.timer);p.resolve(data);
  }catch(e){fail(e);}
 });
 function wait(id){
  if(failure||closed||pending)return Promise.reject(failure??Error('Tier worker unavailable'));
  return new Promise((resolve,reject)=>{
   const timer=setTimeout(()=>fail(Error('Tier scorer timed out')),timeoutMs);
   pending={id,resolve,reject,timer};
  });
 }
 async function close(){
  if(closed)return;
  closed=true;if(pending){const p=pending;pending=null;clearTimeout(p.timer);p.reject(Error('Tier scorer closed'));}
  child.stdin.end();
  const timer=setTimeout(()=>child.kill(),3000);
  try{await exited;}finally{clearTimeout(timer);lines.close();}
 }
 try{
  const ready=await wait(0);
  if(ready.ensembleSha256!==digests.ensemble||ready.maskedSha256!==(digests['masked-model']??null)||ready.encoder?.onnxSha256!==digests.onnx||ready.encoder?.tokenizerSha256!==digests.tokenizer||masked&&(ready.maskedEncoder?.onnxSha256!==digests['masked-onnx']||ready.maskedEncoder?.tokenizerSha256!==digests['masked-tokenizer']))throw Error('Tier worker provenance mismatch');
  const digest=hash(JSON.stringify({digests,ready,pack:hash(JSON.stringify(pack))}));
  const scoreBatch=async(sentences,triples)=>{
   const id=++next,response=wait(id);
   try{child.stdin.write(JSON.stringify({schema:'BFL-tier-request/0',id,sentences,triples})+'\n');}catch(e){fail(e);}
   return response;
  };
  const evaluator=createTierEvaluator({ensemble,pack,masked,scoreBatch});
  return {...evaluator,ensemble,digest,masked,close,provenance:{digests,runtime:ready.runtime,encoder:ready.encoder,maskedEncoder:ready.maskedEncoder}};
 }catch(e){await close();throw e;}
}
