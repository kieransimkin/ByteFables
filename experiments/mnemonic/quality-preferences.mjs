// Pairwise reward-model fine-tuning with explicit provenance and group split.
// All training data must be illustrative/public synthetic sentences, never secrets.
import { CRITERIA, qualityFeatures, trainQuality, validateLabels } from './quality-model.mjs';
const norm=s=>s.trim().toLowerCase().replace(/\s+/g,' ');
const sigmoid=x=>1/(1+Math.exp(-Math.max(-40,Math.min(40,x))));
const dot=(a,b)=>a.reduce((sum,x,i)=>sum+x*b[i],0);
const target=c=>c==='left'?1:c==='right'?0:0.5;
const vector=(f,keys)=>keys.map(k=>f[k]??0);
export function preferencePairsFromRatings(labels){
 validateLabels(labels);
 const groups=new Map();
 for(const r of labels.rows){
  const key=r.split+':'+r.group;
  if(!groups.has(key))groups.set(key,[]);
  groups.get(key).push(r);
 }
 const rows=[];
 for(const rs of groups.values())for(let i=0;i<rs.length;i++)for(let j=i+1;j<rs.length;j++)for(const criterion of CRITERIA){
  const a=rs[i],b=rs[j],diff=a.ratings[criterion]-b.ratings[criterion];
  // Same-rubric ties are meaningful but weak evidence, not new human votes.
  rows.push({group:a.group,split:a.split,criterion,left:a.text,right:b.text,choice:diff>0?'left':diff<0?'right':'tie',source:'derived-from-illustrative-ordinal-ratings'});
 }
 return {schema:'BFL-preferences/0',rows};
}
export function validatePreferences(preferences,labels){
 validateLabels(labels);
 if(preferences?.schema!=='BFL-preferences/0'||!Array.isArray(preferences.rows)||!preferences.rows.length||preferences.rows.length>100000)throw Error('Invalid preference dataset');
 // A text used by the absolute training model cannot enter a held-out pair,
 // even if the pair was collected under a different group identifier.
 const splitByText=new Map(labels.rows.map(r=>[norm(r.text),r.split])),splitByGroup=new Map(labels.rows.map(r=>[r.group,r.split]));
 const seen=new Set(),counts={train:0,holdout:0},sources=Object.create(null);
 for(const r of preferences.rows){
  if(!r||typeof r.group!=='string'||!r.group||!['train','holdout'].includes(r.split)||!CRITERIA.includes(r.criterion)||typeof r.source!=='string'||!r.source||typeof r.left!=='string'||typeof r.right!=='string'||r.left.length>2048||r.right.length>2048||!r.left.trim()||!r.right.trim()||!['left','right','tie'].includes(r.choice))throw Error('Invalid preference row');
  if(splitByGroup.has(r.group)&&splitByGroup.get(r.group)!==r.split)throw Error('Preference group leakage');
  splitByGroup.set(r.group,r.split);
  const a=norm(r.left),b=norm(r.right);
  if(a===b)throw Error('Preference pair must contain different sentences');
  for(const text of [a,b]){
   if(splitByText.has(text)&&splitByText.get(text)!==r.split)throw Error('Preference text leakage');
   splitByText.set(text,r.split);
  }
  // Reversed copies count as duplicate votes from the same source. Multiple
  // explicitly distinct raters can disagree; retain that disagreement.
  const key=JSON.stringify([r.source,r.criterion,...[a,b].sort()]);
  if(seen.has(key))throw Error('Duplicate comparison from same source');
  seen.add(key);counts[r.split]++;sources[r.source]=(sources[r.source]??0)+1;
 }
 if(!counts.train)throw Error('Training comparisons required');
 return {counts,sources:{...sources}};
}
function pairDifference(row,keys,semantic=null){
 const a=qualityFeatures(row.left,semantic),b=qualityFeatures(row.right,semantic);
 return keys.map(k=>(a[k]??0)-(b[k]??0));
}
function metrics(rows,model){
 let loss=0,brier=0,correct=0,decisive=0,ties=0;
 for(const r of rows){
  const y=target(r.choice),p=sigmoid(dot(model.weights[r.criterion],pairDifference(r,model.keys,model.semantic??null)));
  loss-=y*Math.log(Math.max(p,1e-12))+(1-y)*Math.log(Math.max(1-p,1e-12));
  brier+=(p-y)**2;
  if(y===0.5)ties++;else{decisive++;correct+=(p>0.5&&y===1)||(p<0.5&&y===0);}
 }
 return {n:rows.length,decisive,ties,accuracy:decisive?correct/decisive:null,logLoss:rows.length?loss/rows.length:null,brier:rows.length?brier/rows.length:null};
}
export function trainPreferences(labels,preferences,{epochs=350,learningRate=0.25,anchor=0.05,semantic=null}={}){
 const info=validatePreferences(preferences,labels);
 if(!Number.isSafeInteger(epochs)||epochs<1||epochs>2000||!Number.isFinite(learningRate)||learningRate<=0||learningRate>1||!Number.isFinite(anchor)||anchor<0||anchor>1)throw Error('Invalid preference training settings');
 const initial=trainQuality(labels,{semantic}),train=preferences.rows.filter(r=>r.split==='train'),holdout=preferences.rows.filter(r=>r.split==='holdout');
 // Add word features only from train-side text, with minimum document support.
 const uniqueTexts=[...new Set(train.flatMap(r=>[r.left,r.right]))],freq=new Map();
 for(const text of uniqueTexts)for(const key of Object.keys(qualityFeatures(text,initial.model.semantic??null)))freq.set(key,(freq.get(key)??0)+1);
 const keys=[...new Set([...initial.model.keys,...[...freq.keys()].filter(k=>!k.startsWith('word:')||freq.get(k)>=2)])].sort();
 const model={...initial.model,keys,weights:{},training:{...initial.model.training,preferences:{epochs,learningRate,anchor,...info}}};
 const originalIndex=new Map(initial.model.keys.map((k,i)=>[k,i]));
 const expanded={...model,weights:{}};
 for(const criterion of CRITERIA){
  const w0=keys.map(k=>originalIndex.has(k)?initial.model.weights[criterion][originalIndex.get(k)]:0),w=[...w0];
  expanded.weights[criterion]=w0;
  const data=train.filter(r=>r.criterion===criterion).map(r=>({x:pairDifference(r,keys,model.semantic??null),y:target(r.choice)}));
  if(data.length)for(let e=0;e<epochs;e++){
   const grad=Array(w.length).fill(0);
   for(const {x,y} of data){const error=sigmoid(dot(w,x))-y;for(let j=0;j<w.length;j++)grad[j]+=error*x[j];}
   for(let j=0;j<w.length;j++)w[j]-=learningRate*(grad[j]/data.length+anchor*(w[j]-w0[j]));
  }
  model.weights[criterion]=w;
 }
 const evaluation=Object.fromEntries(CRITERIA.map(k=>{
  const rows=holdout.filter(r=>r.criterion===k);
  return [k,{before:metrics(rows,expanded),after:metrics(rows,model)}];
 }));
 return {model,evaluation:{ordinalBaseline:initial.evaluation,pairwise:evaluation},warning:'Pairwise preferences train relative utility, not calibrated probabilities, memorability or security. Derived illustrative comparisons are not independent human votes.'};
}
