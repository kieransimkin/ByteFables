// External evaluation only; do not fit or tune on CoLA.
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {readFileSync} from 'node:fs';
import {join} from 'node:path';
import {pathToFileURL} from 'node:url';
import {trainQuality,predictQuality} from './quality-model.mjs';
import {LABEL_SHA,foldPlan,pairs} from './glimmerfable-grouped-quality-diagnostic.mjs';
import {fit,corrected,ARMS} from './glimmerfable-coherence-offset.mjs';
import {trainDirection,directionScore} from './glimmerfable-word-order-probe.mjs';

export const COMMIT='dd095d3646ed05a315280aaa8ed4ec84ba435b3e';
export const SOURCES=Object.freeze({
 in_domain_dev:{blob:'c416c553db72e0e117e887037802431a8886140e',n:527,positive:365,negative:162,groups:17},
 out_of_domain_dev:{blob:'7772750a3b19bd9c97f35647d34b041b2b34b447',n:516,positive:354,negative:162,groups:6}
});
const hash=x=>createHash('sha256').update(x).digest('hex');
const normalize=s=>s.toLowerCase().match(/[a-z]+/g)?.join(' ')??'';
const mean=xs=>xs.length?xs.reduce((a,b)=>a+b,0)/xs.length:null;
const MODELS=[...ARMS,'class-direction','constant'];
export function blobHash(raw){
 return createHash('sha1').update('blob '+raw.length+'\0').update(raw).digest('hex');
}
export function parse(raw,expected){
 assert.equal(blobHash(raw),expected.blob,'Corpus blob mismatch');
 const text=new TextDecoder('utf-8',{fatal:true}).decode(raw);
 const rows=text.split(/\r?\n/).filter(Boolean).map((line,index)=>{
  const fields=line.split('\t');
  assert.equal(fields.length,4);assert.ok(fields[0]&&['0','1'].includes(fields[1])&&fields[3].trim());
  return {index,group:fields[0],label:Number(fields[1]),text:fields[3]};
 });
 assert.equal(rows.length,expected.n);
 assert.equal(rows.filter(r=>r.label===1).length,expected.positive);
 assert.equal(rows.filter(r=>r.label===0).length,expected.negative);
 assert.equal(new Set(rows.map(r=>r.group)).size,expected.groups);
 return rows;
}
export function metrics(rows,arm){
 const labels=rows.map(r=>r.label),scores=rows.map(r=>r.scores[arm]);
 assert.ok(scores.every(Number.isFinite));
 const ordering=pairs(labels,scores);
 // All binary unequal-label pairs are positive/negative comparisons: AUROC.
 const positives=labels.filter(v=>v===1).length,negatives=labels.length-positives;
 assert.equal(ordering.comparable,positives*negatives);
 return {n:rows.length,positives,negatives,auc:ordering.accuracy,comparablePairs:ordering.comparable,
  concordant:ordering.concordant,discordant:ordering.discordant,tied:ordering.tied,
  positiveMean:mean(rows.filter(r=>r.label===1).map(r=>r.scores[arm])),
  negativeMean:mean(rows.filter(r=>r.label===0).map(r=>r.scores[arm]))};
}
export function summarize(rows){
 const groups=[...new Set(rows.map(r=>r.group))].sort();
 const byGroup=Object.fromEntries(groups.map(g=>[g,Object.fromEntries(MODELS.map(a=>[a,metrics(rows.filter(r=>r.group===g),a)]))]));
 return {groups:groups.length,byGroup,byArm:Object.fromEntries(MODELS.map(a=>{
  const defined=groups.map(g=>byGroup[g][a]).filter(r=>r.auc!==null);
  return [a,{...metrics(rows,a),macroWithinSourceAuc:mean(defined.map(r=>r.auc)),definedSources:defined.length}];
 }))};
}
export function evaluate(dataset,files){
 const f=foldPlan(dataset)[0];
 const {model}=trainQuality(dataset);
 const base=text=>predictQuality(model,text).coherent;
 const weights=Object.fromEntries(ARMS.slice(1).map(a=>[a,fit(f.train,base,a)]));
 const direction=trainDirection(f.train),existing=new Set(dataset.rows.map(r=>normalize(r.text)));
 const result={},allGroups=new Set();
 for(const [split,source] of Object.entries(SOURCES)){
  const rows=parse(files[split],source),groups=new Set(rows.map(r=>r.group));
  assert.ok([...groups].every(g=>!allGroups.has(g)));for(const g of groups)allGroups.add(g);
  const scored=rows.map(r=>{
   const overlap=existing.has(normalize(r.text));
   const scores={...Object.fromEntries(ARMS.map(a=>[a,corrected(base,weights[a],r.text,a)])),
    'class-direction':directionScore(direction,r.text),constant:0};
   return {index:r.index,group:r.group,label:r.label,textSha256:hash(r.text),overlap,scores};
  });
  const distinct=scored.filter(r=>!r.overlap);
  result[split]={source,overlaps:scored.length-distinct.length,rows:scored,
   all:summarize(scored),withoutKnownIllustrativeOverlap:summarize(distinct)};
 }
 return {schema:'BFL-glimmerfable-external-acceptability/1',modelFamily:'GlimmerFable',labelsSha256:LABEL_SHA,
  corpusCommit:COMMIT,arms:MODELS,splits:result,selectedModel:null,trainedOnExternalCorpus:false,humanMemorabilityMeasured:false,
  limitations:'CoLA acceptability is not story coherence, absurdity, diligence or recall. Evaluation only; no thresholds or model selection. Source-level AUC excludes undefined groups. No new human data.'};
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
 const directory=process.argv[2];assert.ok(directory,'Usage: glimmerfable-external-acceptability.mjs CORPUS_DIRECTORY');
 const labels=readFileSync(new URL('./quality-labels-v0.json',import.meta.url));assert.equal(hash(labels),LABEL_SHA);
 const files=Object.fromEntries(Object.keys(SOURCES).map(k=>[k,readFileSync(join(directory,k+'.tsv'))]));
 console.log(JSON.stringify(evaluate(JSON.parse(labels),files),null,2));
}
