// Exploratory coherence-only residual fits. Frozen six-head model remains unchanged.
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {readFileSync} from 'node:fs';
import {pathToFileURL} from 'node:url';
import {trainQuality,predictQuality} from './quality-model.mjs';
import {foldPlan,LABEL_SHA,pairs,median} from './glimmerfable-grouped-quality-diagnostic.mjs';
import {perturb,wordClass} from './glimmerfable-word-order-probe.mjs';

const hash=x=>createHash('sha256').update(x).digest('hex');
export const ARMS=Object.freeze(['frozen','bias','symmetric','directional']);
export const OPTIONS=Object.freeze({epochs:600,learningRate:.5,l2:.015});
const CLASSES=['connector','adverb-suffix','past-suffix','progressive-suffix','s-suffix','other'];
const KEYS=['^',...CLASSES].flatMap(a=>[...CLASSES,'$'].map(b=>a+' '+b));
const mean=xs=>xs.length?xs.reduce((s,x)=>s+x,0)/xs.length:null;
const sigmoid=x=>1/(1+Math.exp(-Math.max(-40,Math.min(40,x))));
const logit=p=>{const q=Math.max(1e-12,Math.min(1-1e-12,p));return Math.log(q/(1-q));};
const dot=(a,b)=>a.reduce((s,x,i)=>s+x*b[i],0);
function transitions(text){
 const seq=['^',...(text.toLowerCase().match(/[a-z]+/g)??[]).map(wordClass),'$'];
 const counts=new Map();
 for(let i=1;i<seq.length;i++){
  const k=seq[i-1]+' '+seq[i];counts.set(k,(counts.get(k)??0)+1);
 }
 return KEYS.map(k=>(counts.get(k)??0)/(seq.length-1));
}
export function features(text,arm){
 assert.ok(ARMS.includes(arm)&&arm!=='frozen');
 if(arm==='bias')return [1];
 const {forward,reverse}=perturb(text),a=transitions(forward),b=transitions(reverse);
 const sym=a.map((x,i)=>(x+b[i])/2),anti=a.map((x,i)=>(x-b[i])/2);
 return arm==='symmetric'?[1,...sym]:[1,...sym,...anti];
}
export function fit(rows,base,arm){
 const X=rows.map(r=>features(r.text,arm));
 const offsets=rows.map(r=>logit(base(r.text)));
 const y=rows.map(r=>r.ratings.coherent/4);
 assert.ok(X.length&&y.every(x=>Number.isFinite(x)&&x>=0&&x<=1));
 const w=Array(X[0].length).fill(0);
 for(let e=0;e<OPTIONS.epochs;e++){
  const g=Array(w.length).fill(0);
  for(let i=0;i<X.length;i++){
   const error=sigmoid(offsets[i]+dot(w,X[i]))-y[i];
   for(let j=0;j<w.length;j++)g[j]+=error*X[i][j];
  }
  for(let j=0;j<w.length;j++)w[j]-=OPTIONS.learningRate*(g[j]/X.length+(j?OPTIONS.l2*w[j]:0));
 }
 assert.ok(w.every(Number.isFinite));
 return w;
}
export function corrected(base,w,text,arm){
 return arm==='frozen'?base(text):sigmoid(logit(base(text))+dot(w,features(text,arm)));
}
function metrics(rows,arm){
 const errors=rows.map(r=>Math.abs(r.label-r.predictions[arm]));
 const high=rows.filter(r=>r.label>=.75&&r.absurd>=.75);
 const changed=rows.filter(r=>r.changed&&r.label>=.75);
 const margin=r=>r.predictions[arm]-r.reversed[arm];
 return {n:rows.length,mae:mean(errors),medianMae:mean(rows.map(r=>Math.abs(r.label-r.median))),
  signedBias:mean(rows.map(r=>r.predictions[arm]-r.label)),
  pairOrder:pairs(rows.map(r=>r.label),rows.map(r=>r.predictions[arm])),
  highAbsurdHighCoherence:{n:high.length,mae:mean(high.map(r=>Math.abs(r.label-r.predictions[arm]))),
   meanDeltaFromFrozen:mean(high.map(r=>r.predictions[arm]-r.predictions.frozen))},
  reversal:{n:changed.length,originalPreferred:changed.filter(r=>margin(r)>1e-12).length,
   reversePreferred:changed.filter(r=>margin(r)<-1e-12).length,
   ties:changed.filter(r=>Math.abs(margin(r))<=1e-12).length}};
}
function summarize(folds){
 const names=[...new Set(folds.flatMap(f=>f.rows.map(r=>r.group)))].sort();
 const byGroup=Object.fromEntries(names.map(g=>{
  const rows=folds.flatMap(f=>f.rows.filter(r=>r.group===g));
  // Pair order only within each fit; avoid comparing predictions across fits.
  const byArm=Object.fromEntries(ARMS.map(a=>{
   const m=metrics(rows,a),perFit=folds.filter(f=>f.rows.some(r=>r.group===g))
    .map(f=>metrics(f.rows.filter(r=>r.group===g),a).pairOrder);
   const comparable=perFit.reduce((s,p)=>s+p.comparable,0);
   return [a,{...m,pairOrder:{comparable,accuracy:comparable?perFit.reduce((s,p)=>s+p.concordant+.5*p.tied,0)/comparable:null}}];
  }));
  return [g,byArm];
 }));
 return {groups:names.length,byGroup,byArm:Object.fromEntries(ARMS.map(a=>{
  const g=names.map(n=>byGroup[n][a]),defined=g.filter(r=>r.pairOrder.accuracy!==null);
  return [a,{macroMae:mean(g.map(r=>r.mae)),macroMedianMae:mean(g.map(r=>r.medianMae)),
   macroSignedBias:mean(g.map(r=>r.signedBias)),
   macroPairAccuracy:mean(defined.map(r=>r.pairOrder.accuracy)),
   groupsBeatingFrozen:g.filter((r,i)=>r.mae<byGroup[names[i]].frozen.mae).length,
   highAbsurdHighCoherenceObservations:g.reduce((s,r)=>s+r.highAbsurdHighCoherence.n,0),
   reversal:Object.fromEntries(['n','originalPreferred','reversePreferred','ties'].map(k=>[k,g.reduce((s,r)=>s+r.reversal[k],0)]))}];
 }))};
}
export function evaluate(dataset){
 const folds=foldPlan(dataset).map(f=>{
  const {model}=trainQuality({...dataset,rows:[...f.train.map(r=>({...r,split:'train'})),...f.holdout.map(r=>({...r,split:'holdout'}))]});
  const base=text=>predictQuality(model,text).coherent;
  const weights=Object.fromEntries(ARMS.slice(1).map(a=>[a,fit(f.train,base,a)]));
  const m=median(f.train.map(r=>r.ratings.coherent/4));
  const rows=f.holdout.map(r=>{
   const p=perturb(r.text),predictions=Object.fromEntries(ARMS.map(a=>[a,corrected(base,weights[a],p.forward,a)]));
   const reversed=Object.fromEntries(ARMS.map(a=>[a,corrected(base,weights[a],p.reverse,a)]));
   assert.ok(['frozen','bias','symmetric'].every(a=>Math.abs(predictions[a]-reversed[a])<=1e-12));
   return {group:r.group,textSha256:hash(r.text),label:r.ratings.coherent/4,absurd:r.ratings.absurd/4,
    median:m,changed:p.changed,predictions,reversed};
  });
  return {id:f.id,heldGroups:f.held,weights,rows};
 });
 return {schema:'BFL-glimmerfable-coherence-offset/1',modelFamily:'GlimmerFable',labelsSha256:LABEL_SHA,
  options:OPTIONS,arms:ARMS,original:summarize(folds.slice(0,1)),cyclic:summarize(folds.slice(1)),folds,
  selectedModel:null,humanQualityMeasured:false,otherHeadsChanged:false,
  limitations:'In-sample base offsets for correction training; no nested tuning. Reused illustrative labels, dependent folds and unlabelled reversals. No native story or human evaluation.'};
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
 const raw=readFileSync(new URL('./quality-labels-v0.json',import.meta.url));
 assert.equal(hash(raw),LABEL_SHA);
 console.log(JSON.stringify(evaluate(JSON.parse(raw)),null,2));
}
