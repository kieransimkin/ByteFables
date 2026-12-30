// Retrospective arithmetic audit of the existing multiplicative story score.
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {readFileSync} from 'node:fs';
import {join} from 'node:path';
import {pathToFileURL} from 'node:url';
import {trainQuality} from './quality-model.mjs';
import {LABEL_SHA} from './glimmerfable-grouped-quality-diagnostic.mjs';
import {REPORT_SHA,replayStories} from './glimmerfable-native-score-stability.mjs';
import {SEEDS,ASSESSMENT,WIDTHS,HEADS} from './proposal-pool-screening.mjs';

const hash=x=>createHash('sha256').update(x).digest('hex');
const EPS=1e-12;
const close=(a,b)=>Number.isFinite(a)&&Number.isFinite(b)&&Math.abs(a-b)<=EPS;
const unit=x=>Number.isFinite(x)&&x>=-EPS&&x<=1+EPS;
const mean=xs=>{assert.ok(xs.length);return xs.reduce((s,x)=>s+x,0)/xs.length;};
const sign=x=>x>EPS?1:x< -EPS?-1:0;

export function components(q){
 const {storyQualityFactor:f,duplicateSentenceFraction:d,oneWordFraction:o,repeatedBigramFraction:b}=q;
 assert.ok([f,d,o,b].every(unit),'Invalid story penalty components');
 assert.ok(close(f,(1-d)*(1-o)*(1-.5*b)),'Story factor mismatch');
 const raw=Object.fromEntries(HEADS.map(k=>[k,q.rawScores[k]]));
 const final=Object.fromEntries(HEADS.map(k=>[k,q[k]]));
 for(const k of HEADS){
  assert.ok(unit(raw[k])&&unit(final[k]));
  assert.ok(close(final[k],raw[k]*f),'Story product mismatch');
 }
 assert.ok(Number.isSafeInteger(q.sentences)&&q.sentences>0);
 return {factor:f,duplicateSentenceFraction:d,oneWordFraction:o,repeatedBigramFraction:b,
  sentences:q.sentences,raw,final};
}

// Average the two possible orders of changing raw score and penalty factor.
// Symmetric exact product identity, not a causal attribution.
export function decompose(a,b,k){
 const r0=a.raw[k],r1=b.raw[k],f0=a.factor,f1=b.factor;
 const rawDelta=r1-r0,factorDelta=f1-f0,finalDelta=b.final[k]-a.final[k];
 const rawContribution=rawDelta*(f0+f1)/2;
 const factorContribution=factorDelta*(r0+r1)/2;
 assert.ok(close(rawContribution+factorContribution,finalDelta),'Product decomposition mismatch');
 return {rawDelta,factorDelta,finalDelta,rawContribution,factorContribution};
}
const DELTAS=['rawDelta','factorDelta','finalDelta','rawContribution','factorContribution'];
function aggregate(rows,k){
 const ds=rows.map(r=>r.heads[k]);
 const sums=Object.fromEntries(DELTAS.map(d=>[d,mean(ds.map(x=>x[d]))]));
 assert.ok(close(sums.rawContribution+sums.factorContribution,sums.finalDelta));
 return {...sums,n:ds.length,rawFinalSignChanges:ds.filter(x=>sign(x.rawDelta)!==sign(x.finalDelta)).length,
  oppositeSignChanges:ds.filter(x=>sign(x.rawDelta)*sign(x.finalDelta)===-1).length,
  aggregateSignChanged:sign(sums.rawDelta)!==sign(sums.finalDelta)};
}
export function summarize(report,rows){
 const index=new Map();
 for(const row of rows){
  const key=[row.seed,row.id,row.panel,row.width,row.index].join(':');
  assert.ok(!index.has(key),'Duplicate story observation');
  index.set(key,row);
 }
 const observations=[],comparisons=[];
 for(const run of report.runs)for(const goal of ['absurd','diligent']){
  const random=run.arms.find(a=>a.arm.id===goal+'-random');
  const screened=run.arms.find(a=>a.arm.id===goal+'-screened');
  const prior=report.paired.find(p=>p.seed===run.seed&&p.goal===goal);
  assert.ok(random&&screened&&prior);
  for(const panel of ASSESSMENT)for(const width of WIDTHS){
   const pairs=[];
   for(let i=0;i<8;i++){
    const a=index.get([run.seed,random.id,panel,width,i].join(':'));
    const b=index.get([run.seed,screened.id,panel,width,i].join(':'));
    assert.ok(a&&b,'Missing matched story');
    const heads=Object.fromEntries(HEADS.map(k=>[k,decompose(a,b,k)]));
    if(random.id===screened.id)assert.ok(Object.values(heads).every(d=>DELTAS.every(k=>d[k]===0)));
    const row={seed:run.seed,goal,panel,width,index:i,randomId:random.id,screenedId:screened.id,
     randomStorySha256:a.storySha256,screenedStorySha256:b.storySha256,heads};
    pairs.push(row);observations.push(row);
   }
   const heads=Object.fromEntries(HEADS.map(k=>[k,aggregate(pairs,k)]));
   for(const k of HEADS)assert.ok(close(heads[k].finalDelta,prior.delta[panel][width][k]),'Frozen paired replay mismatch');
   comparisons.push({seed:run.seed,goal,panel,width,heads});
  }
 }
 assert.equal(observations.length,128);assert.equal(comparisons.length,16);
 const byGoalWidth=Object.fromEntries(['absurd','diligent'].flatMap(goal=>WIDTHS.map(width=>{
  const cohort=observations.filter(r=>r.goal===goal&&r.width===width);
  assert.equal(cohort.length,32);
  return [goal+':'+width,{goal,width,heads:Object.fromEntries(HEADS.map(k=>[k,aggregate(cohort,k)]))}];
 })));
 const factors=Object.fromEntries(WIDTHS.map(w=>{
  const cohort=rows.filter(r=>r.width===w);
  assert.ok(cohort.length);
  return [w,{n:cohort.length,meanFactor:mean(cohort.map(r=>r.factor)),
   minFactor:Math.min(...cohort.map(r=>r.factor)),maxFactor:Math.max(...cohort.map(r=>r.factor)),
   unpenalized:cohort.filter(r=>close(r.factor,1)).length,
   duplicateSentences:cohort.filter(r=>r.duplicateSentenceFraction>0).length,
   oneWordFragments:cohort.filter(r=>r.oneWordFraction>0).length,
   repeatedBigrams:cohort.filter(r=>r.repeatedBigramFraction>0).length}];
 }));
 return {factors,observations,comparisons,byGoalWidth};
}
export function evaluate(directory,dataset){
 const raw=readFileSync(join(directory,'report.json'));assert.equal(hash(raw),REPORT_SHA);
 const report=JSON.parse(raw),{model}=trainQuality(dataset),rows=[];
 assert.equal(model.semantic,undefined);
 assert.deepEqual(report.runs.map(r=>r.seed),SEEDS);
 const replay=replayStories(directory,report,[{id:'original',model}],{observeOriginal:({quality,scores,...r})=>{
  const c=components(quality);
  for(const k of HEADS)assert.ok(close(c.final[k],scores.original[k]));
  rows.push({...r,...c});
 }});
 assert.equal(rows.length,224);assert.equal(replay.length,rows.length);
 return {schema:'BFL-glimmerfable-story-score-decomposition/1',modelFamily:'GlimmerFable',
  sourceReportSha256:REPORT_SHA,labelsSha256:LABEL_SHA,rows,...summarize(report,rows),
  selectedModel:null,humanMemorabilityMeasured:false,
  limitations:'Exact arithmetic of fixed existing proxy, not causal or human evidence. Reused assessment stories; no selection or penalty change.'};
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
 const directory=process.argv[2];assert.ok(directory,'Usage: glimmerfable-story-score-decomposition.mjs SCREENING_DIRECTORY');
 const raw=readFileSync(new URL('./quality-labels-v0.json',import.meta.url));assert.equal(hash(raw),LABEL_SHA);
 console.log(JSON.stringify(evaluate(directory,JSON.parse(raw)),null,2));
}
