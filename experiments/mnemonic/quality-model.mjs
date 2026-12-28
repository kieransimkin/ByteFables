// Offline multi-output quality scorer. No candidate can access this model.
// Labels 0..4; sigmoid regression predicts ordinal quality / 4. Not calibrated
// probability, objective truth, human preference, or a measured recall rate.
import { lexicalAnnotations } from './conditional-profiles.mjs';
import { validateSemanticEmbeddings, semanticFeatures } from './semantic-quality-features.mjs';
import { LEXICAL_OBJECTIVES } from './lexical-fitness.mjs';
export const CRITERIA=Object.freeze(['cool','absurd','diligent','vivid','coherent','rhythm']);
export const OBJECTIVES=Object.freeze(['compact',...CRITERIA,'balanced',...LEXICAL_OBJECTIVES,'compatibility','semanticDistinctiveness']);
const lexical=new Map();
for(const row of lexicalAnnotations()){
 const tags=lexical.get(row.word)??new Set();for(const tag of row.tags)tags.add(tag);lexical.set(row.word,tags);
}
const imageWords=new Set(('silver violet crimson glowing golden midnight shadows lightning comets stars storms waves mountains glaciers cliffs reefs ruins forests caves islands pines oceans bridges towers windows birds whales wolves ravens eagles foxes ghosts dragons penguins pirates lanterns flames sparks moon sun dawn dusk ancient frozen icy misty hidden distant wild fearless lonely').split(' '));
const weakWords=new Set(('things somewhere something objects stuff went did looked worked moved people').split(' '));
const procedural=new Set(('carefully methodically consistently diligently systematically thoroughly precisely accurately before after verified checked calibrated recorded catalogued approved inspected measured reviewed compared tested secured filed labelled sorted counted').split(' '));
const commonConnectors=new Set(['before','after','beneath','over','at','through','into','near','with','and']);
const tokens=s=>s.toLowerCase().match(/[a-z]+/g)??[];
function syllableProxy(w){return Math.max(1,(w.replace(/e$/,'').match(/[aeiouy]+/g)??[]).length);}
export function qualityFeatures(text,semantic=null){
 const words=tokens(text),n=words.length||1,set=new Set(words),f=Object.create(null);
 const has=(w,p)=>[...(lexical.get(w)??[])].some(t=>p(t));
 const frac=pred=>words.filter(pred).length/n;
 f.bias=1;f.length=Math.min(words.length,16)/16;f.unique=set.size/n;
 f.repetition=(words.length-set.size)/n;f.letterMean=words.reduce((a,w)=>a+Math.min(w.length,16),0)/(16*n);
 f.syllableProxy=words.reduce((a,w)=>a+Math.min(syllableProxy(w),6),0)/(6*n);
 f.image=frac(w=>imageWords.has(w));f.weak=frac(w=>weakWords.has(w));f.procedural=frac(w=>procedural.has(w));
 f.connectors=frac(w=>commonConnectors.has(w));f.known=frac(w=>lexical.has(w));
 f.absurdActor=frac(w=>has(w,t=>t.startsWith('absurd:')&&t.endsWith(':actor')));
 f.absurdAction=frac(w=>has(w,t=>t.startsWith('absurd:')&&(t.endsWith(':transitive')||t.endsWith(':intransitive'))));
 f.absurdObject=frac(w=>has(w,t=>t.startsWith('absurd:')&&t.endsWith(':object')));
 f.diligentActor=frac(w=>has(w,t=>t.startsWith('diligent:')&&t.endsWith(':actor')));
 f.diligentAction=frac(w=>has(w,t=>t.startsWith('diligent:')&&t.endsWith(':transitive')));
 f.diligentObject=frac(w=>has(w,t=>t.startsWith('diligent:')&&t.endsWith(':object')));
 f.modifier=frac(w=>has(w,t=>t.endsWith('-modifier')));
 f.manner=frac(w=>has(w,t=>t.endsWith(':manner')));
 f.absurdPair=Number(f.absurdActor>0&&f.absurdAction>0);
 f.diligentPair=Number(f.diligentActor>0&&f.diligentAction>0);
 f.action=Number(f.absurdAction>0||f.diligentAction>0||words.some(w=>/ed$/.test(w)));
 f.noAction=1-f.action;f.short=Number(words.length<3);
 f.alliteration=0;f.endRhyme=0;
 for(let i=1;i<words.length;i++){f.alliteration+=Number(words[i][0]===words[i-1][0]);f.endRhyme+=Number(words[i].slice(-2)===words[i-1].slice(-2));}
 f.alliteration/=Math.max(1,words.length-1);f.endRhyme/=Math.max(1,words.length-1);
 f.repeatedBigram=0;const bg=new Set();
 for(let i=1;i<words.length;i++){const key=words[i-1]+' '+words[i];if(bg.has(key))f.repeatedBigram++;bg.add(key);}
 f.repeatedBigram/=Math.max(1,words.length-1);
 // Lexical evidence, not a hand-written output classification.
 for(const w of set)f['word:'+w]=1/Math.sqrt(n);
 if(semantic)Object.assign(f,semanticFeatures(semantic,text));
 return f;
}
export function validateLabels(dataset){
 if(dataset?.schema!=='BFL-quality-labels/0'||!Array.isArray(dataset.criteria)||JSON.stringify(dataset.criteria)!==JSON.stringify(CRITERIA)||!Array.isArray(dataset.rows)||dataset.rows.length<10||dataset.rows.length>100000)throw Error('Invalid labelled quality dataset');
 const groups=new Map(),seen=new Set(),counts={train:0,holdout:0};
 for(const r of dataset.rows){
  if(typeof r.group!=='string'||!r.group||!['train','holdout'].includes(r.split)||typeof r.source!=='string'||!r.source||typeof r.text!=='string'||r.text.length>2048||!r.text.trim()||!r.ratings||Object.keys(r.ratings).length!==CRITERIA.length)throw Error('Invalid quality label');
  if(groups.has(r.group)&&groups.get(r.group)!==r.split)throw Error('Group leakage between train and holdout');groups.set(r.group,r.split);
  const key=r.text.toLowerCase().trim();if(seen.has(key))throw Error('Duplicate labelled text');seen.add(key);
  for(const k of CRITERIA)if(!Number.isInteger(r.ratings[k])||r.ratings[k]<0||r.ratings[k]>4)throw Error('Invalid criterion rating');
  counts[r.split]++;
 }
 if(counts.train<5||counts.holdout<5)throw Error('Train and held-out groups required');
 return counts;
}
const sigmoid=x=>1/(1+Math.exp(-Math.max(-40,Math.min(40,x))));
function dot(weights,features){let sum=0;for(let i=0;i<weights.length;i++)sum+=weights[i]*features[i];return sum;}
function vector(f,keys){return keys.map(k=>f[k]??0);}
export function trainQuality(dataset,{epochs=600,learningRate=0.5,l2=0.015,semantic=null}={}){
 const counts=validateLabels(dataset);
 if(semantic)semantic=JSON.parse(JSON.stringify(validateSemanticEmbeddings(semantic)));
 if(!Number.isSafeInteger(epochs)||epochs<1||epochs>2000||!Number.isFinite(learningRate)||learningRate<=0||learningRate>1||!Number.isFinite(l2)||l2<0||l2>1)throw Error('Invalid training options');
 const train=dataset.rows.filter(r=>r.split==='train'),holdout=dataset.rows.filter(r=>r.split==='holdout');
 const fs=train.map(r=>qualityFeatures(r.text,semantic)),freq=new Map();
 for(const f of fs)for(const k of Object.keys(f))freq.set(k,(freq.get(k)??0)+1);
 const keys=[...freq.keys()].filter(k=>!k.startsWith('word:')||freq.get(k)>=2).sort();
 const X=fs.map(f=>vector(f,keys)),weights={};
 for(const k of CRITERIA){
  const w=Array(keys.length).fill(0);
  for(let e=0;e<epochs;e++){
   const grad=Array(keys.length).fill(0);
   for(let i=0;i<X.length;i++){
    const error=sigmoid(dot(w,X[i]))-train[i].ratings[k]/4;
    for(let j=0;j<w.length;j++)grad[j]+=error*X[i][j];
   }
   for(let j=0;j<w.length;j++)w[j]-=learningRate*(grad[j]/X.length+(keys[j]==='bias'?0:l2*w[j]));
  }
  weights[k]=w;
 }
 const model={schema:'BFL-quality-model/0',criteria:[...CRITERIA],keys,weights,training:{epochs,learningRate,l2,counts}};
 if(semantic)model.semantic=semantic;
 const evaluation={};
 for(const k of CRITERIA){
  const prior=train.reduce((sum,r)=>sum+r.ratings[k]/4,0)/train.length;
  let mae=0,baselineMae=0,correct=0,baselineCorrect=0,tp=0,tn=0,pos=0,neg=0;
  for(const r of holdout){
   const actual=r.ratings[k]/4,score=predictQuality(model,r.text)[k],positive=actual>=0.75,high=score>=0.75;
   mae+=Math.abs(score-actual);baselineMae+=Math.abs(prior-actual);
   correct+=high===positive;baselineCorrect+=(prior>=0.75)===positive;
   if(positive){pos++;tp+=high;}else{neg++;tn+=!high;}
  }
  evaluation[k]={n:holdout.length,mae:mae/holdout.length,baselineMae:baselineMae/holdout.length,accuracy:correct/holdout.length,
   baselineAccuracy:baselineCorrect/holdout.length,positive:pos,negative:neg,balancedAccuracy:pos&&neg?(tp/pos+tn/neg)/2:null};
 }
 return {model,evaluation};
}
export function predictQuality(model,text){
 if(model?.schema!=='BFL-quality-model/0'||typeof text!=='string')throw Error('Invalid quality model/input');
 const x=vector(qualityFeatures(text,model.semantic??null),model.keys),result={};
 for(const k of CRITERIA)result[k]=sigmoid(dot(model.weights[k],x));
 return result;
}
export function scoreStory(model,text){
 const sentences=text.split('. ').map(s=>s.endsWith('.')?s:s+'.').filter(s=>s.trim().length>1);
 if(!sentences.length)throw Error('No sentences to score');
 const rawScores=Object.fromEntries(CRITERIA.map(k=>[k,0]));
 const unique=new Set(),bigrams=new Set();let single=0,adjacent=0,bigramCount=0,repeatedBigrams=0,previous=null;
 for(const s of sentences){
  const ws=tokens(s),key=ws.join(' '),q=predictQuality(model,s);
  for(const k of CRITERIA)rawScores[k]+=q[k]/sentences.length;
  unique.add(key);if(ws.length<2)single++;
  if(key===previous)adjacent++;previous=key;
  // Only count within-sentence bigrams, not artificial boundary pairs.
  for(let i=1;i<ws.length;i++){
   const bg=ws[i-1]+' '+ws[i];bigramCount++;if(bigrams.has(bg))repeatedBigrams++;bigrams.add(bg);
  }
 }
 const duplicateSentenceFraction=1-unique.size/sentences.length,oneWordFraction=single/sentences.length;
 const repeatedBigramFraction=repeatedBigrams/Math.max(1,bigramCount);
 // Explicit research penalty, not a learned measure of memory. Recurring
 // characters are allowed; exact sentence repetition and fragments reduce
 // the score. Bigram repetition is discounted more gently.
 const storyQualityFactor=(1-duplicateSentenceFraction)*(1-oneWordFraction)*(1-0.5*repeatedBigramFraction);
 const score=Object.fromEntries(CRITERIA.map(k=>[k,rawScores[k]*storyQualityFactor]));
 const words=tokens(text);
 return {...score,rawScores,storyQualityFactor,duplicateSentenceFraction,oneWordFraction,repeatedBigramFraction,
  adjacentRepeatFraction:adjacent/Math.max(1,sentences.length-1),
  repeatFraction:(words.length-new Set(words).size)/Math.max(1,words.length),sentences:sentences.length};
}
export function objectiveValue(scores,objective){
 if(objective==='compact')return 0;
 if(objective==='balanced')return Math.min(1,2*Math.min(scores.absurd,scores.diligent));
 if(!CRITERIA.includes(objective)&&!LEXICAL_OBJECTIVES.includes(objective)&&objective!=='compatibility'&&objective!=='semanticDistinctiveness')throw Error('Unknown quality objective');
 if(!Number.isFinite(scores[objective]))throw Error('Missing objective evidence: '+objective);
 return scores[objective];
}
