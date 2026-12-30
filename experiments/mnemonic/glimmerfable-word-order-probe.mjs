// Controlled word-order stress test; no changes to the frozen quality model.
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {readFileSync} from 'node:fs';
import {pathToFileURL} from 'node:url';
import {CRITERIA,qualityFeatures,predictQuality,trainQuality} from './quality-model.mjs';
import {foldPlan,LABEL_SHA,pairs} from './glimmerfable-grouped-quality-diagnostic.mjs';

const hash=x=>createHash('sha256').update(x).digest('hex');
const tokens=text=>text.toLowerCase().match(/[a-z]+/g)??[];
const mean=xs=>xs.length?xs.reduce((a,b)=>a+b,0)/xs.length:null;
const EPS=1e-12;
const CONNECTORS=new Set(['before','after','beneath','over','at','through','into','near','with','and','in','on','of','to','from','for','by','under','during']);
const CLASSES=['connector','adverb-suffix','past-suffix','progressive-suffix','s-suffix','other'];
export function wordClass(w){
 if(CONNECTORS.has(w))return 'connector';
 if(w.endsWith('ly'))return 'adverb-suffix';
 if(w.endsWith('ed'))return 'past-suffix';
 if(w.endsWith('ing'))return 'progressive-suffix';
 if(w.endsWith('s'))return 's-suffix';
 return 'other';
}
export function perturb(text){
 const ws=tokens(text),forward=ws.join(' '),reverse=[...ws].reverse().join(' ');
 return {forward,reverse,changed:forward!==reverse,wordCount:ws.length};
}
export function trainDirection(rows){
 const counts=new Map(),contexts=new Map(),vocabulary=[...CLASSES,'$'];
 let examples=0;
 for(const r of rows){
  if(r.ratings.coherent<3)continue;
  const seq=['^',...tokens(r.text).map(wordClass),'$'];
  if(seq.length<3)continue;
  examples++;
  for(let i=1;i<seq.length;i++){
   const a=seq[i-1],b=seq[i],key=a+' '+b;
   counts.set(key,(counts.get(key)??0)+1);
   contexts.set(a,(contexts.get(a)??0)+1);
  }
 }
 assert.ok(examples>0,'No high-coherence illustrative training rows');
 return {examples,counts,contexts,vocabulary};
}
export function directionScore(model,text){
 const seq=['^',...tokens(text).map(wordClass),'$'];
 let total=0;
 for(let i=1;i<seq.length;i++){
  const a=seq[i-1],b=seq[i];
  total+=Math.log((1+(model.counts.get(a+' '+b)??0))/
   (model.vocabulary.length+(model.contexts.get(a)??0)));
 }
 return total/(seq.length-1);
}
export function probe(model,direction,row){
 const p=perturb(row.text);
 const a=qualityFeatures(p.forward),b=qualityFeatures(p.reverse);
 const keys=[...new Set([...Object.keys(a),...Object.keys(b)])].sort();
 const differences=keys.filter(k=>a[k]!==b[k]);
 const forward=predictQuality(model,p.forward),reverse=predictQuality(model,p.reverse);
 const deltas=Object.fromEntries(CRITERIA.map(k=>[k,forward[k]-reverse[k]]));
 const dirForward=directionScore(direction,p.forward),dirReverse=directionScore(direction,p.reverse);
 // The exact frozen, nonsemantic feature map is reversal-invariant.
 assert.equal(differences.length,0,'Frozen feature reversal invariance changed');
 assert.ok(CRITERIA.every(k=>Math.abs(deltas[k])<=EPS),'Frozen score reversal invariance changed');
 return {group:row.group,textSha256:hash(row.text),forwardSha256:hash(p.forward),reverseSha256:hash(p.reverse),
  changed:p.changed,wordCount:p.wordCount,coherentLabel:row.ratings.coherent,
  featureDifferences:differences,forward,reverse,deltas,directionForward:dirForward,directionReverse:dirReverse,
  directionMargin:dirForward-dirReverse};
}
function ordering(rows){
 const changed=rows.filter(r=>r.changed);
 const high=changed.filter(r=>r.coherentLabel>=3);
 const sign=x=>x>EPS?1:x< -EPS?-1:0;
 return {rows:rows.length,changed:changed.length,unchanged:rows.length-changed.length,
  exactFeatureCollisions:changed.filter(r=>!r.featureDifferences.length).length,
  frozenHeadTies:Object.fromEntries(CRITERIA.map(k=>[k,changed.filter(r=>Math.abs(r.deltas[k])<=EPS).length])),
  highCoherenceChanged:high.length,
  directionPrefersOriginal:high.filter(r=>sign(r.directionMargin)>0).length,
  directionPrefersReverse:high.filter(r=>sign(r.directionMargin)<0).length,
  directionTies:high.filter(r=>sign(r.directionMargin)===0).length,
  meanDirectionMargin:mean(high.map(r=>r.directionMargin)),
  coherenceOrderingFrozen:pairs(rows.map(r=>r.coherentLabel),rows.map(r=>r.forward.coherent)),
  coherenceOrderingDirection:pairs(rows.map(r=>r.coherentLabel),rows.map(r=>r.directionForward))};
}
export function evaluate(dataset){
 const folds=foldPlan(dataset).map(f=>{
  assert.ok(f.train.every(r=>!f.held.includes(r.group)));
  const input={...dataset,rows:[...f.train.map(r=>({...r,split:'train'})),...f.holdout.map(r=>({...r,split:'holdout'}))]};
  const {model}=trainQuality(input);
  assert.equal(model.semantic,undefined);
  const direction=trainDirection(f.train);
  const rows=f.holdout.map(r=>probe(model,direction,r));
  const groupNames=[...new Set(rows.map(r=>r.group))].sort();
  return {id:f.id,heldGroups:f.held,highCoherenceTrainingRows:direction.examples,rows,
   byGroup:Object.fromEntries(groupNames.map(g=>[g,ordering(rows.filter(r=>r.group===g))])),summary:ordering(rows)};
 });
 return {schema:'BFL-glimmerfable-word-order-probe/1',modelFamily:'GlimmerFable',labelsSha256:LABEL_SHA,
  original:folds[0],cyclic:folds.slice(1),selectedModel:null,humanQualityMeasured:false,
  limitations:'Reversal is a controlled token-order perturbation, not a human-labelled negative. Suffix classes are not POS tags. Direction score is an exploratory train-only comparator, not a coherence probability. Reused illustrative labels and overlapping folds; no native story or memory outcome.'};
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
 const raw=readFileSync(new URL('./quality-labels-v0.json',import.meta.url));
 assert.equal(hash(raw),LABEL_SHA);
 console.log(JSON.stringify(evaluate(JSON.parse(raw)),null,2));
}
