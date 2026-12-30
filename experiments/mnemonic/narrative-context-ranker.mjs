// Experimental GlimmerFable ranking head, separate from the frozen codec and quality model.
import assert from 'node:assert/strict';
import {validateCorpus} from './narrative-contrast-benchmark.mjs';
export const MODEL='GlimmerFable';
export const SCHEMA='BFL-narrative-context-ranker/1';
export const MODES=Object.freeze(['surface','transition','context']);
export const OPTIONS=Object.freeze({epochs:1000,rate:0.2,l2:0.01,scaleFloor:0.05});
const STOP=new Set('a an the and or but of to in on at by for from with into as is was were are be been being it its they them their he she his her we our i you that this these those did do does had has have only then than rather while not no each both'.split(' '));
const PRONOUN=new Set('he she it they him her them his its their'.split(' '));
const words=t=>t.toLowerCase().match(/[a-z]+/g)??[];
const mean=xs=>xs.length?xs.reduce((s,x)=>s+x,0)/xs.length:0;
const dot=(a,b)=>a.reduce((s,x,i)=>s+x*b[i],0);
const div=(x,n)=>n?x/n:0;
const inter=(a,b)=>[...a].filter(x=>b.has(x)).length;
const jaccard=(a,b)=>div(inter(a,b),a.size+b.size-inter(a,b));
const pairs=ws=>{
 const p=[];
 for(let i=0;i<ws.length;i++)for(let j=i+1;j<Math.min(ws.length,i+6);j++)if(ws[i]!==ws[j])p.push(ws[i]+' '+ws[j]);
 return p;
};
export const KEYS=Object.freeze({
 surface:Object.freeze(['length','unique','sentences','meanSentenceLength','contentFraction']),
 transition:Object.freeze(['adjacentOverlap','firstVsLaterPronoun','adjacentGiven','adjacentOrderReuse','adjacentOrderReverse','locality']),
 context:Object.freeze(['contextGiven','contextOrderReuse','contextOrderReverse','contextOrderBalance','contextNearestOverlap','finalOrderReuse','finalOrderReverse'])
});
function keysFor(mode){
 assert.ok(MODES.includes(mode),'Unknown feature mode');
 return MODES.slice(0,MODES.indexOf(mode)+1).flatMap(m=>KEYS[m]);
}
export function features(text){
 assert.ok(typeof text==='string'&&text.length>0&&text.length<=2048);
 const raw=text.split('. ').map(words).filter(s=>s.length);
 assert.ok(raw.length>0);
 const all=raw.flat(),content=raw.map(s=>s.filter(w=>!STOP.has(w))),sets=content.map(s=>new Set(s)),edges=content.map(pairs);
 const adjacent=[],allPairs=[],given=[],reuse=[],reverse=[],ctxGiven=[],ctxReuse=[],ctxReverse=[],ctxBalance=[],nearest=[];
 for(let i=0;i<sets.length;i++)for(let j=i+1;j<sets.length;j++)allPairs.push(jaccard(sets[i],sets[j]));
 const priorWords=new Set(sets[0]),priorEdges=new Set(edges[0]);
 for(let i=1;i<sets.length;i++){
  const s=sets[i],p=edges[i],prev=new Set(edges[i-1]);
  adjacent.push(jaccard(sets[i-1],s));given.push(div(inter(s,sets[i-1]),s.size));
  const matches=(pool,rev)=>div(p.filter(x=>pool.has(rev?x.split(' ').reverse().join(' '):x)).length,p.length);
  reuse.push(matches(prev,false));reverse.push(matches(prev,true));
  ctxGiven.push(div(inter(s,priorWords),s.size));ctxReuse.push(matches(priorEdges,false));ctxReverse.push(matches(priorEdges,true));
  ctxBalance.push(ctxReuse.at(-1)-ctxReverse.at(-1));
  nearest.push(Math.max(...sets.slice(0,i).map(x=>jaccard(x,s))));
  for(const x of s)priorWords.add(x);for(const x of p)priorEdges.add(x);
 }
 return {
  length:Math.min(all.length,128)/128,unique:div(new Set(all).size,all.length),sentences:Math.min(raw.length,16)/16,
  meanSentenceLength:Math.min(mean(raw.map(s=>s.length)),32)/32,contentFraction:div(content.flat().length,all.length),
  adjacentOverlap:mean(adjacent),firstVsLaterPronoun:mean(raw.slice(1).map(s=>Number(PRONOUN.has(s[0]))))-Number(PRONOUN.has(raw[0][0])),
  adjacentGiven:mean(given),adjacentOrderReuse:mean(reuse),adjacentOrderReverse:mean(reverse),locality:mean(adjacent)-mean(allPairs),
  contextGiven:mean(ctxGiven),contextOrderReuse:mean(ctxReuse),contextOrderReverse:mean(ctxReverse),contextOrderBalance:mean(ctxBalance),
  contextNearestOverlap:mean(nearest),finalOrderReuse:ctxReuse.at(-1)??0,finalOrderReverse:ctxReverse.at(-1)??0
 };
}
const logisticLoss=x=>Math.max(0,-x)+Math.log1p(Math.exp(-Math.abs(x)));
export function fit(corpus,mode){
 validateCorpus(corpus);
 const keys=keysFor(mode),training=corpus.families.filter(f=>f.split==='train').flatMap(f=>f.pairs);
 const diffs=training.map(p=>{const a=features(p.positive),b=features(p.negative);return keys.map(k=>a[k]-b[k]);});
 // Fit scales from training differences only. Fixed floor prevents tiny noise amplification.
 const scales=keys.map((_,j)=>Math.max(OPTIONS.scaleFloor,...diffs.map(d=>Math.abs(d[j]))));
 const X=diffs.map(d=>d.map((v,j)=>v/scales[j])),w=keys.map(()=>0);
 const loss=()=>mean(X.map(x=>logisticLoss(dot(w,x))))+OPTIONS.l2*dot(w,w)/2;
 const initialLoss=loss();
 for(let ep=0;ep<OPTIONS.epochs;ep++){
  const g=keys.map(()=>0);
  for(const x of X){
   const z=dot(w,x),q=z>=0?Math.exp(-z)/(1+Math.exp(-z)):1/(1+Math.exp(z));
   for(let j=0;j<g.length;j++)g[j]-=q*x[j]/X.length;
  }
  for(let j=0;j<w.length;j++)w[j]-=OPTIONS.rate*(g[j]+OPTIONS.l2*w[j]);
 }
 assert.ok(loss()<=initialLoss+1e-12);
 return {schema:SCHEMA,family:MODEL,mode,keys,scales,weights:w,options:{...OPTIONS},trainingPairIds:training.map(p=>p.id),initialLoss,finalLoss:loss()};
}
export function score(model,text){
 assert.equal(model.schema,SCHEMA);assert.equal(model.family,MODEL);
 assert.deepEqual(model.keys,keysFor(model.mode));
 assert.equal(model.keys.length,model.scales.length);assert.equal(model.keys.length,model.weights.length);
 assert.ok(model.scales.every(x=>Number.isFinite(x)&&x>=OPTIONS.scaleFloor)&&model.weights.every(Number.isFinite));
 const f=features(text);return dot(model.weights,model.keys.map((k,j)=>f[k]/model.scales[j]));
}
