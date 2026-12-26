// Trainable role-conditioned low-rank bilinear compatibility scorer.
// Distinct from a transformer, a parser, or a guarantee of English quality.
// Only the host fitness loop uses these weights, never the BFL interpreter.
const D=64,MAX_ROWS=20000,MAX_RANK=16;
const finite=x=>typeof x==='number'&&Number.isFinite(x);
const word=w=>typeof w==='string'&&/^[a-z]{1,64}$/.test(w);
const tokens=s=>typeof s==='string'&&/^[A-Z][a-z]*(?: [a-z]+){2,4}\.$/.test(s)?s.slice(0,-1).toLowerCase().split(' '):null;
const dot=(a,b)=>a.reduce((s,x,i)=>s+x*b[i],0);
const sigmoid=x=>1/(1+Math.exp(-Math.max(-40,Math.min(40,x))));
const logLoss=(z,y)=>Math.max(z,0)-y*z+Math.log1p(Math.exp(-Math.abs(z)));
const clone=x=>JSON.parse(JSON.stringify(x));
const cache=new WeakMap();
function vectorOK(v){return Array.isArray(v)&&v.length===D&&v.every(x=>Number.isInteger(x)&&x>=-127&&x<=127)&&v.some(x=>x!==0);}
function validateVectors(data){
 if(data?.schema!=='BFL-contextual-vectors/0'||data.dimension!==D||data.scale!==127||!data.provenance||!data.roles||!data.vectors)throw Error('Invalid contextual vector manifest');
 const roleSets={};
 for(const k of ['actors','verbs','targets','modifiers']){
  const xs=data.roles[k];if(!Array.isArray(xs)||!xs.length||xs.length>20000||xs.some(x=>!word(x))||new Set(xs).size!==xs.length)throw Error('Invalid contextual role vocabulary');
  roleSets[k]=new Set(xs);
 }
 const known={nouns:new Set([...roleSets.actors,...roleSets.targets]),verbs:roleSets.verbs};
 const vectors={};
 for(const k of ['nouns','verbs']){
  const rows=data.vectors[k];
  if(!rows||typeof rows!=='object'||Array.isArray(rows)||!Object.keys(rows).length||Object.keys(rows).length>20000)throw Error('Invalid contextual vectors');
  vectors[k]=new Map();
  for(const [w,v] of Object.entries(rows)){
   if(!known[k].has(w)||!vectorOK(v))throw Error('Invalid contextual vector '+w);
   vectors[k].set(w,v.map(x=>x/127));
  }
 }
 const meanTarget=Array(D).fill(0),targets=[...roleSets.targets].filter(w=>vectors.nouns.has(w));
 if(!targets.length)throw Error('No covered contextual targets');
 for(const w of targets)for(let j=0;j<D;j++)meanTarget[j]+=vectors.nouns.get(w)[j]/targets.length;
 return {roleSets,vectors,meanTarget};
}
function extract(text,{roleSets:r,vectors}){
 const ws=tokens(text);if(!ws)return null;
 // Only the explicitly studied SVO language (optional subject/object
 // adjectives). Ambiguous analyses abstain; no hidden action lookup.
 const analyses=[];
 for(const sm of [0,1])for(const om of [0,1]){
  if(ws.length!==3+sm+om)continue;
  const a=ws[sm],v=ws[sm+1],t=ws.at(-1);
  if(!r.actors.has(a)||!r.verbs.has(v)||!r.targets.has(t)||sm&&!r.modifiers.has(ws[0])||om&&!r.modifiers.has(ws.at(-2)))continue;
  analyses.push({a,v,t});
 }
 if(analyses.length!==1)return null;
 const {a,v,t}=analyses[0],av=vectors.nouns.get(a),vv=vectors.verbs.get(v),tv=vectors.nouns.get(t);
 if(!av||!vv||!tv)return null;
 return {actor:a,verb:v,target:t,a:av,v:vv,t:tv};
}
function context(r,mode){return mode==='verb'?r.v:[...r.a,...r.v];}
function pairRows(data,index){
 if(data?.schema!=='BFL-contextual-contrasts/0'||!data.provenance||!Array.isArray(data.rows)||!data.rows.length||data.rows.length>MAX_ROWS)throw Error('Invalid contextual contrasts');
 const groups=new Map(),seen=new Set(),blocks=new Map(),rows=[];
 for(const row of data.rows){
  const l=tokens(row.left),r=tokens(row.right);
  if(!l||!r||l.length!==3||r.length!==3||l[0]!==r[0]||l[1]!==r[1]||l[2]===r[2]||row.verb!==l[1]||!word(row.lemma)||!['train','holdout'].includes(row.split)||!['left','right'].includes(row.choice)||!['original','reciprocal'].includes(row.kind))throw Error('Invalid matched contrast');
  if(groups.has(row.lemma)&&groups.get(row.lemma)!==row.split)throw Error('Lemma leakage across splits');
  groups.set(row.lemma,row.split);
  const key=[l[0],l[1],...[l[2],r[2]].sort()].join(' ');
  if(seen.has(key))throw Error('Duplicate contextual contrast');seen.add(key);
  if(row.kind==='reciprocal'){
   if(typeof row.block!=='string'||!row.block)throw Error('Missing reciprocal block');
   if(!blocks.has(row.block))blocks.set(row.block,[]);
   blocks.get(row.block).push({row,l,r});
  }else if(row.block!==null)throw Error('Unexpected reciprocal block');
  const a=extract(row.left,index),b=extract(row.right,index);
  rows.push({row,a,b,covered:!!a&&!!b,y:row.choice==='left'?1:0});
 }
 for(const block of blocks.values()){
  if(block.length!==2)throw Error('Incomplete reciprocal block');
  const [x,y]=block,targets=z=>z.row.choice==='left'?[z.l[2],z.r[2]]:[z.r[2],z.l[2]],a=targets(x),b=targets(y);
  if(x.row.split!==y.row.split||x.row.lemma===y.row.lemma||x.l[0]!==y.l[0]||a[0]!==b[1]||a[1]!==b[0])throw Error('Invalid reciprocal swap');
 }
 if(!rows.some(r=>r.covered&&r.row.split==='train')||!rows.some(r=>r.covered&&r.row.split==='holdout'))throw Error('Insufficient covered contrasts');
 return rows;
}
function initial(seed){
 let x=seed>>>0||1;
 return ()=>{x^=x<<13;x^=x>>>17;x^=x<<5;return (x>>>0)/4294967296;};
}
function train(rows,{rank,contextMode,epochs,learningRate,l2,seed}){
 const C=contextMode==='verb'?D:2*D,N=D+rank*(C+D),rand=initial(seed),w=Array(N).fill(0);
 for(let i=D;i<N;i++)w[i]=(rand()*2-1)*.15;
 const m=Array(N).fill(0),v=Array(N).fill(0);
 const train=rows.filter(r=>r.covered&&r.row.split==='train').map(r=>({c:context(r.a,contextMode),d:r.a.t.map((x,i)=>x-r.b.t[i]),y:r.y}));
 for(let epoch=1;epoch<=epochs;epoch++){
  const g=Array(N).fill(0);
  for(const {c,d,y} of train){
   let z=0;for(let j=0;j<D;j++)z+=w[j]*d[j];
   const projections=[];
   for(let h=0;h<rank;h++){
    const u=D+h*(C+D),t=u+C;let a=0,b=0;
    for(let j=0;j<C;j++)a+=w[u+j]*c[j];
    for(let j=0;j<D;j++)b+=w[t+j]*d[j];
    projections.push([a,b]);z+=a*b;
   }
   const e=(sigmoid(z)-y)/train.length;
   for(let j=0;j<D;j++)g[j]+=e*d[j];
   for(let h=0;h<rank;h++){
    const u=D+h*(C+D),t=u+C,[a,b]=projections[h];
    for(let j=0;j<C;j++)g[u+j]+=e*b*c[j];
    for(let j=0;j<D;j++)g[t+j]+=e*a*d[j];
   }
  }
  // Deterministic full-batch Adam, fixed hyperparameters, no holdout tuning.
  for(let j=0;j<N;j++){
   const grad=g[j]+l2*w[j];m[j]=.9*m[j]+.1*grad;v[j]=.999*v[j]+.001*grad*grad;
   w[j]-=learningRate*(m[j]/(1-.9**epoch))/(Math.sqrt(v[j]/(1-.999**epoch))+1e-8);
  }
 }
 return w;
}
function logit(model,a){
 const c=context(a,model.contextMode),C=c.length,w=model.weights;let z=0;
 for(let j=0;j<D;j++)z+=w[j]*a.t[j];
 for(let h=0;h<model.rank;h++){
  const u=D+h*(C+D),t=u+C;let x=0,y=0;
  for(let j=0;j<C;j++)x+=w[u+j]*c[j];
  for(let j=0;j<D;j++)y+=w[t+j]*a.t[j];
  z+=x*y;
 }
 return z;
}
export function validateContextualModel(model){
 if(!model||typeof model!=='object'||model.schema!=='BFL-contextual-reward/0'||!['verb','actor-verb'].includes(model.contextMode)||!Number.isInteger(model.rank)||model.rank<0||model.rank>MAX_RANK||!model.provenance)throw Error('Invalid contextual model');
 if(cache.has(model))return model;
 const C=model.contextMode==='verb'?D:2*D,N=D+model.rank*(C+D);
 if(!Array.isArray(model.weights)||model.weights.length!==N||model.weights.some(x=>!finite(x)||Math.abs(x)>1000))throw Error('Invalid contextual model weights');
 cache.set(model,validateVectors(model.features));return model;
}
export function predictCompatibility(model,text){
 validateContextualModel(model);const index=cache.get(model),a=extract(text,index);
 // Centre within the same actor/verb context against the fixed public
 // target mean. This preserves all pairwise ordering, removes an arbitrary
 // target-pool offset, and is still not a calibrated acceptability score.
 return a?{score:sigmoid(logit(model,{...a,t:a.t.map((x,i)=>x-index.meanTarget[i])})),covered:true}:{score:null,covered:false};
}
export function scoreCompatibilityStory(model,text){
 const sentences=text.split('. ').map(s=>s.endsWith('.')?s:s+'.');
 if(!sentences.length)throw Error('Empty story');
 let sum=0,n=0;
 for(const s of sentences){const p=predictCompatibility(model,s);if(p.covered){sum+=p.score;n++;}}
 return {compatibility:sum/sentences.length,contextCoverage:n/sentences.length,coveredMean:n?sum/n:null};
}
function metrics(model,rows){
 let covered=0,correct=0,loss=0,margin=0;const blocks=new Map();
 for(const r of rows){
  if(!r.covered)continue;
  const z=logit(model,r.a)-logit(model,r.b),signed=r.y?z:-z,ok=signed>1e-10;
  covered++;correct+=ok;loss+=logLoss(z,r.y);margin+=signed;
  if(r.row.block){if(!blocks.has(r.row.block))blocks.set(r.row.block,[]);blocks.get(r.row.block).push(ok);}
 }
 const complete=[...blocks.values()].filter(x=>x.length===2);
 return {pairs:rows.length,covered,coverage:rows.length?covered/rows.length:0,correct,accuracy:covered?correct/covered:null,
  logLoss:covered?loss/covered:null,meanMargin:covered?margin/covered:null,coveredBlocks:complete.length,
  bothCorrect:complete.filter(x=>x.every(Boolean)).length,blockAccuracy:complete.length?complete.filter(x=>x.every(Boolean)).length/complete.length:null};
}
export function trainContextual(data,features,{rank=8,epochs=220,learningRate=.025,l2=.002,seed=0x43545830}={}){
 if(!Number.isInteger(rank)||rank<1||rank>MAX_RANK||!Number.isInteger(epochs)||epochs<1||epochs>1000||!finite(learningRate)||learningRate<=0||learningRate>.2||!finite(l2)||l2<0||l2>1||!Number.isSafeInteger(seed))throw Error('Invalid contextual training options');
 const snapshot=clone(features),index=validateVectors(snapshot),rows=pairRows(data,index);
 const models={},evaluation={};
 // All hyperparameters and the primary model are fixed before evaluation.
 for(const [name,r,contextMode] of [['target-only',0,'verb'],['verb-target',rank,'verb'],['actor-verb-target',rank,'actor-verb']]){
  const weights=train(rows,{rank:r,contextMode,epochs,learningRate,l2,seed});
  const model={schema:'BFL-contextual-reward/0',rank:r,contextMode,weights,features:snapshot,
   provenance:{data:data.provenance,features:snapshot.provenance},training:{epochs,learningRate,l2,seed}};
  validateContextualModel(model);models[name]=model;
  evaluation[name]=Object.fromEntries(['train','holdout'].map(s=>{
   const group=rows.filter(r=>r.row.split===s);
   return [s,{all:metrics(model,group),original:metrics(model,group.filter(r=>r.row.kind==='original')),reciprocal:metrics(model,group.filter(r=>r.row.kind==='reciprocal'))}];
  }));
 }
 return {model:models['actor-verb-target'],evaluation,parameterCounts:Object.fromEntries(Object.entries(models).map(([k,v])=>[k,v.weights.length]))};
}
