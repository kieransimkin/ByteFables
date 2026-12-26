// Matched, fixed held-out sentence and preference comparisons. No human data.
import { readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { trainQuality,CRITERIA,predictQuality,qualityFeatures,validateLabels } from './quality-model.mjs';
import { trainPreferences,preferencePairsFromRatings } from './quality-preferences.mjs';
const load=name=>{const raw=readFileSync(new URL(name,import.meta.url),'utf8');return {raw,data:JSON.parse(raw)};};
const a=load('./quality-labels-v0.json'),b=load('./quality-labels-v1.json');
validateLabels(a.data);validateLabels(b.data);
const oldKeys=new Set(a.data.rows.map(r=>r.text.toLowerCase()));
const oldHeld=a.data.rows.filter(r=>r.split==='holdout'),newHeld=b.data.rows.filter(r=>r.split==='holdout'&&!oldKeys.has(r.text.toLowerCase()));
function metrics(model,rows){
 return Object.fromEntries(CRITERIA.map(k=>{
  let mae=0,correct=0,tp=0,tn=0,pos=0,neg=0;
  for(const r of rows){
   const y=r.ratings[k]/4,p=predictQuality(model,r.text)[k],high=p>=.75,positive=y>=.75;
   mae+=Math.abs(y-p);correct+=high===positive;
   if(positive){pos++;tp+=high;}else{neg++;tn+=!high;}
  }
  return [k,{n:rows.length,mae:mae/rows.length,accuracy:correct/rows.length,balancedAccuracy:pos&&neg?(tp/pos+tn/neg)/2:null}];
 }));
}
function pairs(model,rows){
 return Object.fromEntries(CRITERIA.map(k=>{
  const relevant=rows.filter(r=>r.criterion===k),decisive=relevant.filter(r=>r.choice!=='tie');let correct=0,loss=0;
  for(const r of relevant){
   const f=qualityFeatures(r.left,model.semantic??null),g=qualityFeatures(r.right,model.semantic??null);
   const logit=model.keys.reduce((sum,key,i)=>sum+model.weights[k][i]*((f[key]??0)-(g[key]??0)),0);
   const p=1/(1+Math.exp(-Math.max(-40,Math.min(40,logit)))),y=r.choice==='left'?1:r.choice==='right'?0:.5;
   if(r.choice!=='tie')correct+=(p>.5&&y===1)||(p<.5&&y===0);
   loss-=y*Math.log(Math.max(p,1e-12))+(1-y)*Math.log(Math.max(1-p,1e-12));
  }
  return [k,{n:relevant.length,decisive:decisive.length,accuracy:decisive.length?correct/decisive.length:null,logLoss:relevant.length?loss/relevant.length:null}];
 }));
}
const oldPairs=preferencePairsFromRatings(a.data),newPairs=preferencePairsFromRatings(b.data);
const oldOrd=trainQuality(a.data),expandedOrd=trainQuality(b.data),oldPref=trainPreferences(a.data,oldPairs),expandedPref=trainPreferences(b.data,newPairs);
const pairGroups=[['original',oldPairs.rows.filter(r=>r.split==='holdout')],['added',newPairs.rows.filter(r=>r.split==='holdout'&&!oldKeys.has(r.left.toLowerCase())&&!oldKeys.has(r.right.toLowerCase()))]];
console.log(JSON.stringify({schema:'BFL-source-quality-benchmark/0',datasets:{original:{sha256:createHash('sha256').update(a.raw).digest('hex'),counts:oldOrd.model.training.counts},expanded:{sha256:createHash('sha256').update(b.raw).digest('hex'),counts:expandedOrd.model.training.counts}},
 ordinal:Object.fromEntries([['original',oldHeld],['added',newHeld]].map(([k,rs])=>[k,{baseline:metrics(oldOrd.model,rs),expanded:metrics(expandedOrd.model,rs)}])),
 preferences:Object.fromEntries(pairGroups.map(([k,rs])=>[k,{baseline:pairs(oldPref.model,rs),expanded:pairs(expandedPref.model,rs)}])),
 knownDifficultContrast:['Cocky cardigans charmed curious crocodiles.','Scarves scolded scarf.'].map(text=>({text,expanded:predictQuality(expandedOrd.model,text)})),
 warning:'Same-author illustrative labels; group-separated splits, not human preference or recall. No automatic change to default reward model.'},null,2));
