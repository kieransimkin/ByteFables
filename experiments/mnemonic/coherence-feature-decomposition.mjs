// Read-only diagnostics for the frozen sentence-quality proxy; no scorer changes.
import assert from 'node:assert/strict';
import {qualityFeatures,scoreStory} from './quality-model.mjs';
const groups={
 form:['length','unique','repetition','letterMean','syllableProxy','short','repeatedBigram'],
 lexical:['image','weak','procedural','connectors','known'],
 profiles:['absurdActor','absurdAction','absurdObject','diligentActor','diligentAction','diligentObject','modifier','manner','absurdPair','diligentPair','action','noAction'],
 rhythm:['alliteration','endRhyme']
};
export const COMPONENTS=Object.freeze(['form','lexical','profiles','rhythm','words','duplicatePenalty','fragmentPenalty','bigramPenalty']);
const map=new Map(Object.entries(groups).flatMap(([g,ks])=>ks.map(k=>[k,g])));
const sum=xs=>xs.reduce((s,x)=>s+x,0),mean=xs=>xs.length?sum(xs)/xs.length:null;
const sigmoid=x=>1/(1+Math.exp(-Math.max(-40,Math.min(40,x))));
const near=(a,b)=>assert.ok(Math.abs(a-b)<=1e-12,'Decomposition mismatch: '+a+' versus '+b);
const parts=text=>text.split('. ').map(s=>s.endsWith('.')?s:s+'.').filter(s=>s.trim().length>1);
export function featureGroup(k){
 if(k==='bias')return 'bias';
 if(k.startsWith('word:'))return 'words';
 assert.ok(map.has(k),'Unclassified model feature: '+k);return map.get(k);
}
export function decompose(model,text){
 assert.equal(model.schema,'BFL-quality-model/0');assert.ok(!model.semantic,'Expected original nonsemantic quality model');
 const keys=model.keys,weights=model.weights.coherent;
 assert.equal(keys.length,weights.length);assert.ok(weights.every(Number.isFinite));assert.equal(new Set(keys).size,keys.length);assert.ok(keys.includes('bias'));
 const bias=weights[keys.indexOf('bias')],base=sigmoid(bias),sentences=parts(text);
 assert.ok(sentences.length);
 const contributions=Object.fromEntries(COMPONENTS.map(k=>[k,0]));
 for(const s of sentences){
  const f=qualityFeatures(s),g=Object.fromEntries(COMPONENTS.slice(0,5).map(k=>[k,0]));
  let logit=0;
  for(const [i,k] of keys.entries()){
   const v=weights[i]*(f[k]??0);logit+=v;
   const group=featureGroup(k);if(group!=='bias')g[group]+=v;
  }
  const delta=logit-bias,raw=sigmoid(logit);
  // Straight-line feature-space attribution from a bias-only baseline.
  // At exact cancellation use the derivative, preserving opposing contributions.
  const slope=delta===0?(bias>-40&&bias<40?base*(1-base):0):(raw-base)/delta;
  near(sum(Object.values(g)),delta);
  for(const k of Object.keys(g))contributions[k]+=g[k]*slope/sentences.length;
 }
 const q=scoreStory(model,text),raw=q.rawScores.coherent;
 near(base+sum(Object.values(contributions)),raw);
 // Telescoping penalty attribution in fixed duplicate -> fragment -> bigram order.
 const d=1-q.duplicateSentenceFraction,f=1-q.oneWordFraction,b=1-.5*q.repeatedBigramFraction;
 contributions.duplicatePenalty=raw*(d-1);
 contributions.fragmentPenalty=raw*d*(f-1);
 contributions.bigramPenalty=raw*d*f*(b-1);
 near(base+sum(Object.values(contributions)),q.coherent);
 return {coherent:q.coherent,raw,factor:q.storyQualityFactor,base,contributions};
}
export function difference(a,b){
 const components=Object.fromEntries(COMPONENTS.map(k=>[k,a.contributions[k]-b.contributions[k]]));
 const coherenceDelta=a.coherent-b.coherent;
 near(sum(Object.values(components)),coherenceDelta);
 return {coherenceDelta,rawDelta:a.raw-b.raw,factorDelta:a.factor-b.factor,components};
}
// Literal token recurrence only: not coreference, entity-grid, or human coherence.
// Locality subtracts all-pairs overlap to separate local ordering from overall repetition.
export function tokenLocality(text){
 const sets=parts(text).map(s=>new Set(s.toLowerCase().match(/[a-z]+/g)??[]));
 if(sets.length<3)return null;
 const j=(a,b)=>{const n=[...a].filter(x=>b.has(x)).length;return n/(a.size+b.size-n||1);};
 const all=[];for(let i=0;i<sets.length;i++)for(let k=i+1;k<sets.length;k++)all.push(j(sets[i],sets[k]));
 return mean(sets.slice(1).map((s,i)=>j(sets[i],s)))-mean(all);
}
export const DOMAIN='BFL-coherence-feature-decomposition/1';
export const PANELS=Object.freeze(['fresh-c','fresh-d']),WIDTHS=Object.freeze([32,33]),N=64;
export function fixtures(panel,hash){
 assert.ok(PANELS.includes(panel));
 return WIDTHS.flatMap(w=>Array.from({length:N},(_,i)=>{const k=DOMAIN+':'+panel+':'+w+':'+i;return (hash(k)+hash(k+':extra')).slice(0,2*w);}));
}
const corr=(x,y)=>{
 assert.equal(x.length,y.length);if(x.length<2||x.every(v=>v===x[0])||y.every(v=>v===y[0]))return null;
 const mx=mean(x),my=mean(y),a=x.map(v=>v-mx),b=y.map(v=>v-my),den=Math.sqrt(sum(a.map(v=>v*v))*sum(b.map(v=>v*v)));
 return den?Math.max(-1,Math.min(1,sum(a.map((v,i)=>v*b[i]))/den)):null;
};
function center(rows,get){
 const groups=new Map();for(const r of rows){if(!groups.has(r.seed))groups.set(r.seed,[]);groups.get(r.seed).push(get(r));}
 return [...groups.values()].flatMap(v=>{const m=mean(v);return v.map(x=>x-m);});
}
export function summarize(rows){
 const result={};
 const metrics=['coherenceDelta','rawDelta','factorDelta',...COMPONENTS,'localityDelta'];
 for(const w of WIDTHS){
  const values=(r,p,k)=>r.panels[p].filter(o=>o.width===w).map(o=>COMPONENTS.includes(k)?o.components[k]:o[k]).filter(v=>v!==null);
  const panelMean=(r,p,k)=>mean(values(r,p,k));
  const stats=(a,b,k)=>{
   const rs=rows.filter(r=>panelMean(r,a,k)!==null&&panelMean(r,b,k)!==null);
   const get=p=>r=>panelMean(r,p,k),x=get(a),y=get(b);
   const obs=p=>rows.flatMap(r=>values(r,p,k));
   const oa=obs(a),ob=obs(b);
   return {candidates:rs.length,observationsA:oa.length,observationsB:ob.length,meanA:mean(oa),meanB:mean(ob),
    rmsA:oa.length?Math.sqrt(mean(oa.map(v=>v*v))):null,rmsB:ob.length?Math.sqrt(mean(ob.map(v=>v*v))):null,
    pooled:corr(rs.map(x),rs.map(y)),withinSeed:corr(center(rs,x),center(rs,y))};
  };
  result[w]=Object.fromEntries(metrics.map(k=>[k,{replay:stats('fresh-a','fresh-b',k),fresh:stats('fresh-c','fresh-d',k)}]));
 }
 return result;
}
