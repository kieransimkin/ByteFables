// Diagnostic only: no model promotion, no training on original holdout.
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {readFileSync} from 'node:fs';
import {pathToFileURL} from 'node:url';
import {CRITERIA,validateLabels,trainQuality,predictQuality} from './quality-model.mjs';

export const LABEL_SHA='80a1fc51b252c3ff3ee3f104ab44418d3e1d4d3a2b76f92f2126dc8851daadd2';
const hash=x=>createHash('sha256').update(x).digest('hex');
const mean=xs=>xs.reduce((a,b)=>a+b,0)/xs.length;
const groups=rows=>[...new Set(rows.map(r=>r.group))].sort();
export function median(xs){
 assert.ok(xs.length);
 const ys=[...xs].sort((a,b)=>a-b),i=Math.floor(ys.length/2);
 return ys.length%2?ys[i]:(ys[i-1]+ys[i])/2;
}
export function pairs(actual,predicted){
 assert.equal(actual.length,predicted.length);
 let concordant=0,discordant=0,tied=0,labelTies=0;
 for(let i=0;i<actual.length;i++)for(let j=i+1;j<actual.length;j++){
  const a=Math.sign(actual[i]-actual[j]),p=Math.sign(predicted[i]-predicted[j]);
  if(!a)labelTies++;
  else if(!p)tied++;
  else if(a===p)concordant++;
  else discordant++;
 }
 const comparable=concordant+discordant+tied;
 return {comparable,concordant,discordant,tied,labelTies,
  accuracy:comparable?(concordant+.5*tied)/comparable:null};
}
export function foldPlan(dataset){
 validateLabels(dataset);
 const train=dataset.rows.filter(r=>r.split==='train'),holdout=dataset.rows.filter(r=>r.split==='holdout');
 const gs=groups(train);
 assert.equal(gs.length,13);assert.equal(train.length,52);assert.equal(holdout.length,20);
 assert.equal(groups(holdout).length,5);
 assert.ok([...gs,...groups(holdout)].every(g=>dataset.rows.filter(r=>r.group===g).length===4));
 return [{id:'original',held:groups(holdout),train,holdout},
  ...gs.map((g,i)=>{
   const held=[g,gs[(i+1)%gs.length]];
   return {id:'cyclic-'+i,held,train:train.filter(r=>!held.includes(r.group)),
    holdout:train.filter(r=>held.includes(r.group))};
  })];
}
export function metrics(rows){
 assert.ok(rows.length);
 return Object.fromEntries(CRITERIA.map(k=>{
  const actual=rows.map(r=>r.actual[k]),pred=rows.map(r=>r.predicted[k]);
  const mae=mean(rows.map(r=>Math.abs(r.actual[k]-r.predicted[k])));
  const meanMae=mean(rows.map(r=>Math.abs(r.actual[k]-r.meanBaseline[k])));
  const medianMae=mean(rows.map(r=>Math.abs(r.actual[k]-r.medianBaseline[k])));
  return [k,{n:rows.length,mae,meanMae,medianMae,deltaVsMedian:mae-medianMae,
   signedBias:mean(rows.map(r=>r.predicted[k]-r.actual[k])),
   pairOrder:pairs(actual,pred)}];
 }));
}
export function evaluateFold(dataset,fold){
 assert.ok(fold.train.every(r=>!fold.held.includes(r.group)));
 assert.ok(fold.holdout.every(r=>fold.held.includes(r.group)));
 const input={...dataset,rows:[...fold.train.map(r=>({...r,split:'train'})),
  ...fold.holdout.map(r=>({...r,split:'holdout'}))]};
 const {model,evaluation}=trainQuality(input);
 const meanBaseline=Object.fromEntries(CRITERIA.map(k=>[k,mean(fold.train.map(r=>r.ratings[k]/4))]));
 const medianBaseline=Object.fromEntries(CRITERIA.map(k=>[k,median(fold.train.map(r=>r.ratings[k]/4))]));
 const rows=fold.holdout.map(r=>({group:r.group,textSha256:hash(r.text),
  actual:Object.fromEntries(CRITERIA.map(k=>[k,r.ratings[k]/4])),
  predicted:predictQuality(model,r.text),meanBaseline,medianBaseline}));
 for(const k of CRITERIA){
  assert.ok(Math.abs(metrics(rows)[k].mae-evaluation[k].mae)<1e-12);
  assert.ok(Math.abs(metrics(rows)[k].meanMae-evaluation[k].baselineMae)<1e-12);
 }
 return {id:fold.id,trainGroups:groups(fold.train),heldGroups:fold.held,
  training:model.training,rows,byGroup:Object.fromEntries(groups(rows).map(g=>[g,metrics(rows.filter(r=>r.group===g))]))};
}
export function summarize(folds){
 const names=[...new Set(folds.flatMap(f=>Object.keys(f.byGroup)))].sort();
 const byGroup=Object.fromEntries(names.map(g=>{
  const entries=folds.filter(f=>Object.hasOwn(f.byGroup,g)).map(f=>f.byGroup[g]);
  return [g,Object.fromEntries(CRITERIA.map(k=>{
   const rs=entries.map(e=>e[k]);
   const comparable=rs.reduce((s,r)=>s+r.pairOrder.comparable,0);
   return [k,{appearances:rs.length,mae:mean(rs.map(r=>r.mae)),
    meanMae:mean(rs.map(r=>r.meanMae)),medianMae:mean(rs.map(r=>r.medianMae)),
    deltaVsMedian:mean(rs.map(r=>r.deltaVsMedian)),signedBias:mean(rs.map(r=>r.signedBias)),
    comparablePairs:comparable,pairAccuracy:comparable?rs.reduce((s,r)=>s+r.pairOrder.concordant+.5*r.pairOrder.tied,0)/comparable:null}];
  }))];
 }));
 return {groups:names.length,byGroup,byHead:Object.fromEntries(CRITERIA.map(k=>{
  const rs=names.map(g=>byGroup[g][k]),defined=rs.filter(r=>r.pairAccuracy!==null);
  return [k,{macroMae:mean(rs.map(r=>r.mae)),macroMeanMae:mean(rs.map(r=>r.meanMae)),
   macroMedianMae:mean(rs.map(r=>r.medianMae)),groupsBeatingMedian:rs.filter(r=>r.deltaVsMedian<0).length,
   worstGroupMae:Math.max(...rs.map(r=>r.mae)),bestGroupMae:Math.min(...rs.map(r=>r.mae)),
   macroWithinGroupPairAccuracy:defined.length?mean(defined.map(r=>r.pairAccuracy)):null,
   groupsWithComparablePairs:defined.length}];
 }))};
}
export function evaluate(dataset){
 const plan=foldPlan(dataset),folds=plan.map(f=>evaluateFold(dataset,f));
 const original=summarize(folds.slice(0,1)),cyclic=summarize(folds.slice(1));
 assert.ok(Object.values(cyclic.byGroup).every(g=>Object.values(g).every(r=>r.appearances===2)));
 return {schema:'BFL-glimmerfable-grouped-quality-diagnostic/1',modelFamily:'GlimmerFable',
  labelsSha256:LABEL_SHA,labelsAreIllustrative:true,original,cyclic,folds,
  selectedModel:null,humanQualityMeasured:false,humanMemorabilityMeasured:false,
  limitations:'Reused illustrative labels; cyclic subset of leave-two-group-out splits, not exhaustive or independent folds. Original holdout excluded from cyclic fits. Sentence predictions only, not native story or human validation.'};
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
 const raw=readFileSync(new URL('./quality-labels-v0.json',import.meta.url));
 assert.equal(hash(raw),LABEL_SHA);
 console.log(JSON.stringify(evaluate(JSON.parse(raw)),null,2));
}
