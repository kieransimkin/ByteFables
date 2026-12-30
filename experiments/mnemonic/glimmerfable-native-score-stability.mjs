// Retrospective training-group sensitivity on exact, previously assessed native stories.
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {readFileSync} from 'node:fs';
import {join} from 'node:path';
import {pathToFileURL} from 'node:url';
import {canonicalJSON} from './functional-ir.mjs';
import {MODEL_HASH_ENCODING,modelSHA256} from './model-evidence-json.mjs';
import {compileGenome} from './functional-genome.mjs';
import {trainQuality,scoreStory} from './quality-model.mjs';
import {foldPlan,LABEL_SHA} from './glimmerfable-grouped-quality-diagnostic.mjs';
import {DOMAIN,SEEDS,WIDTHS,ASSESSMENT,HEADS,ARMS,fixtures} from './proposal-pool-screening.mjs';

export const REPORT_SHA='9b02531cfe36c132cbf4c69e9bdc69bc53e66728806e8287a97e05082f02503e';
const hash=x=>createHash('sha256').update(x).digest('hex');
const mean=xs=>{assert.ok(xs.length);return xs.reduce((a,b)=>a+b,0)/xs.length;};
const EPS=1e-12;
const close=(a,b)=>Number.isFinite(a)&&Number.isFinite(b)&&Math.abs(a-b)<=EPS;

export function fitModels(dataset){
 return foldPlan(dataset).map(f=>{
  assert.ok(f.train.every(r=>!f.held.includes(r.group)&&r.split==='train'));
  const {model}=trainQuality({...dataset,rows:[...f.train.map(r=>({...r,split:'train'})),...f.holdout.map(r=>({...r,split:'holdout'}))]});
  return {id:f.id,model,modelSha256:modelSHA256(model),
   trainGroups:[...new Set(f.train.map(r=>r.group))].sort(),heldGroups:f.held};
 });
}
export function replayStories(directory,report,models,{observeOriginal=null}={}){
 assert.ok(observeOriginal===null||typeof observeOriginal==='function');
 const result=[];
 assert.equal(report.schema,DOMAIN);
 assert.equal(report.source.labelsSha256,LABEL_SHA);
 assert.equal(report.selectedModel,null);assert.equal(report.admittedSources,0);
 assert.deepEqual(report.runs.map(r=>r.seed),SEEDS);
 for(const run of report.runs){
  const lockRaw=readFileSync(join(directory,'lock-'+run.seed+'.json'));
  assert.equal(hash(lockRaw),run.lockSha256);
  const lock=JSON.parse(lockRaw),ref=report.source.referenceId;
  assert.equal(lock.reference.id,ref);
  assert.deepEqual(run.arms.map(a=>a.arm),ARMS);
  assert.deepEqual(lock.choices.map(a=>a.selectedId),run.arms.map(a=>a.id));
  const qualified=new Set([ref,...lock.choices.filter(a=>a.gate==='qualified').map(a=>a.shortlistId)]);
  const cohorts=new Map([[ref,run.baseline]]);
  for(const arm of run.arms){
   assert.ok(qualified.has(arm.id));
   if(cohorts.has(arm.id))assert.deepEqual(cohorts.get(arm.id),arm.quality);
   else cohorts.set(arm.id,arm.quality);
  }
  for(const [id,quality] of cohorts){
   assert.match(id,/^[a-f0-9]{64}$/);
   const genome=JSON.parse(readFileSync(join(directory,id+'.genome.json')));
   assert.equal(hash(canonicalJSON(genome)),id);
   const codec=compileGenome(genome);assert.equal(codec.id,id);
   for(const panel of ASSESSMENT){
    const xs=fixtures(run.seed,panel,hash);
    assert.equal(hash(JSON.stringify(xs)),run.assessmentFixtureSha256[panel]);
    for(const width of WIDTHS){
     const subset=xs.filter(x=>x.length===width*2),old=quality[panel].rows[width];
     assert.equal(subset.length,8);assert.equal(old.length,8);
     for(const [index,x] of subset.entries()){
      const enc=codec.run('encode',[x]).value;assert.equal(enc.tag,'some');
      assert.deepEqual(codec.run('decode',[enc.value]).value,{tag:'some',value:x});
      assert.equal(enc.value.trim().split(/\s+/).length,width===32?23:24);
      const storySha256=hash(enc.value);assert.equal(storySha256,old[index].storySha256);
      let originalQuality;
      const scores=Object.fromEntries(models.map(m=>{
       const q=scoreStory(m.model,enc.value);
       if(m.id==='original')originalQuality=q;
       const heads=Object.fromEntries(HEADS.map(k=>[k,q[k]]));
       assert.ok(Object.values(heads).every(v=>Number.isFinite(v)&&v>=0&&v<=1));
       return [m.id,heads];
      }));
      for(const k of HEADS)assert.ok(close(scores.original[k],old[index].scores[k]),'Frozen story score replay mismatch');
      const row={seed:run.seed,id,panel,width,index,storySha256,scores};
      if(observeOriginal)observeOriginal({...row,quality:originalQuality});
      result.push(row);
     }
    }
   }
  }
 }
 assert.equal(result.length,224);
 return result;
}
export function signs(original,subsets){
 assert.ok(Number.isFinite(original)&&subsets.length===13&&subsets.every(Number.isFinite));
 const sign=x=>x>EPS?1:x< -EPS?-1:0;
 return {original,min:Math.min(...subsets),max:Math.max(...subsets),mean:mean(subsets),
  positive:subsets.filter(x=>sign(x)>0).length,negative:subsets.filter(x=>sign(x)<0).length,
  tied:subsets.filter(x=>sign(x)===0).length,sameSign:subsets.filter(x=>sign(x)===sign(original)).length};
}
export function summarize(report,rows,fitIds){
 assert.equal(fitIds.length,14);assert.equal(fitIds[0],'original');
 const index=new Map();
 for(const r of rows){
  const key=[r.seed,r.id,r.panel,r.width].join(':');
  if(!index.has(key))index.set(key,[]);
  index.get(key).push(r);
 }
 function score(seed,id,panel,width,fit,k){
  const rr=index.get([seed,id,panel,width].join(':'));
  assert.ok(rr&&rr.length===8&&rr.every((r,i)=>r.index===i));
  return mean(rr.map(r=>r.scores[fit][k]));
 }
 const comparisons=[];
 for(const run of report.runs){
  for(const goal of ['absurd','diligent']){
   const random=run.arms.find(a=>a.arm.id===goal+'-random');
   const screened=run.arms.find(a=>a.arm.id===goal+'-screened');
   for(const panel of ASSESSMENT)for(const width of WIDTHS){
    const deltas=Object.fromEntries(fitIds.map(fit=>[fit,Object.fromEntries(HEADS.map(k=>[k,
     score(run.seed,screened.id,panel,width,fit,k)-score(run.seed,random.id,panel,width,fit,k)]))]));
    const old=report.paired.find(p=>p.seed===run.seed&&p.goal===goal);
    for(const k of HEADS)assert.ok(close(deltas.original[k],old.delta[panel][width][k]),'Frozen paired replay mismatch');
    comparisons.push({seed:run.seed,goal,panel,width,randomId:random.id,screenedId:screened.id,
     sameId:random.id===screened.id,deltas,stability:Object.fromEntries(HEADS.map(k=>[k,
      signs(deltas.original[k],fitIds.slice(1).map(f=>deltas[f][k]))]))});
   }
  }
 }
 assert.equal(comparisons.length,16);
 const byGoalWidth=Object.fromEntries(['absurd','diligent'].flatMap(goal=>WIDTHS.map(width=>{
  const cohort=comparisons.filter(r=>r.goal===goal&&r.width===width);assert.equal(cohort.length,4);
  const fitMeans=Object.fromEntries(fitIds.map(f=>[f,Object.fromEntries(HEADS.map(k=>[k,mean(cohort.map(r=>r.deltas[f][k]))]))]));
  return [goal+':'+width,{goal,width,fitMeans,stability:Object.fromEntries(HEADS.map(k=>[k,
   signs(fitMeans.original[k],fitIds.slice(1).map(f=>fitMeans[f][k]))]))}];
 })));
 return {comparisons,byGoalWidth};
}
export function evaluate(directory,dataset){
 const raw=readFileSync(join(directory,'report.json'));assert.equal(hash(raw),REPORT_SHA);
 const report=JSON.parse(raw),models=fitModels(dataset);
 const rows=replayStories(directory,report,models);
 return {schema:'BFL-glimmerfable-native-score-stability/1',modelFamily:'GlimmerFable',
  sourceReportSha256:REPORT_SHA,labelsSha256:LABEL_SHA,modelHashEncoding:MODEL_HASH_ENCODING,
  fits:models.map(({model,...m})=>m),rows,...summarize(report,rows,models.map(m=>m.id)),
  selectedModel:null,admittedSources:0,humanMemorabilityMeasured:false,
  limitations:'Retrospective fixed native stories, overlapping training subsets, no new selection or independent human labels. Ranges are observed sensitivity, not confidence intervals or calibrated uncertainty.'};
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
 const directory=process.argv[2];assert.ok(directory,'Usage: glimmerfable-native-score-stability.mjs SCREENING_DIRECTORY');
 const raw=readFileSync(new URL('./quality-labels-v0.json',import.meta.url));assert.equal(hash(raw),LABEL_SHA);
 console.log(JSON.stringify(evaluate(directory,JSON.parse(raw)),null,2));
}
