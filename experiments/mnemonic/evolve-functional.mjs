// Deterministic evolutionary search over functional ASTs and linked grammar genes.
// Search and validation use public synthetic inputs only.
import { canonicalJSON } from './functional-ir.mjs';
import { createHash } from 'node:crypto';
import { validateCandidate, syntheticFixtures } from './functional-genome.mjs';
import { makeSeed, MODES, FILTERS, MAPPINGS } from './functional-seeds.mjs';
import { typedCrossover, growAST, growFunction, mutateStructure, crossoverResources, mutateStoryStructure } from './functional-genetics.mjs';
import { verifyConstruction } from './functional-certificate.mjs';
import { founderCatalogue } from './functional-founders.mjs';
import { trainDefaultQuality, scoreGenomeQuality } from './quality-fitness.mjs';
import { OBJECTIVES, CRITERIA, objectiveValue } from './quality-model.mjs';
import { LEXICAL_OBJECTIVES,validateLexicalEvidence } from './lexical-fitness.mjs';
import { corpusFounders } from './corpus-source-packs.mjs';
import { constructiveCatalogue,switchConstruction,rotateWordRanks,pruneWordRanks,changeWordBudget } from './constructive-search.mjs';
import { validateContextualModel } from './contextual-reward.mjs';
import { evaluateGenome } from './candidate-evaluation.mjs';
import { LANGUAGE_POLICIES, mutateReferenceLanguage } from './grammar-language-policy.mjs';
export function randomSource(seed){
 let state=seed>>>0;
 const next=n=>{
  if(!Number.isSafeInteger(n)||n<1||n>0x100000000)throw Error('Invalid random range');
  // Use equal-width intervals of the full 32-bit output, with rejection of
  // the incomplete final interval. Avoid the LCG's correlated low bits.
  const width=Math.floor(0x100000000/n),limit=width*n;
  do{state=(Math.imul(state,1664525)+1013904223)>>>0;}while(state>=limit);
  return Math.floor(state/width);
 };
 next.snapshot=()=>state;return next;
}
const copy=x=>JSON.parse(JSON.stringify(x));
function walk(x,path=[],out=[]){
 if(x&&typeof x==='object'){
  if(typeof x.op==='string')out.push({path,expression:x});
  for(const [k,v] of Object.entries(x))walk(v,[...path,Array.isArray(x)?Number(k):k],out);
 }
 return out;
}
function replaceAt(g,path,value){
 const out=copy(g);let parent=out;
 for(const k of path.slice(0,-1))parent=parent[k];
 parent[path.at(-1)]=copy(value);return out;
}
export function mutateAST(g,rand){
 const nodes=walk(g.program, ['program']).filter(({expression:e})=>e.op==='nat'||e.op==='bool'||e.op==='prim'&&['add','sub','mul','div','mod','lt','natEq'].includes(e.name));
 if(!nodes.length)return copy(g);
 const {path,expression:e}=nodes[rand(nodes.length)];const replacement=copy(e);
 if(e.op==='nat'){const x=BigInt(e.value);replacement.value=String(rand(2)?x+1n:x===0n?1n:x-1n);}
 else if(e.op==='bool')replacement.value=!e.value;
 else{const set=['lt','natEq'].includes(e.name)?['lt','natEq']:['add','sub','mul','div','mod'];replacement.name=set[rand(set.length)];}
 return replaceAt(g,path,replacement);
}
export function crossoverAST(a,b,rand){
 const left=walk(a.program,['program']),right=walk(b.program,['program']);
 if(!left.length||!right.length)return copy(a);
 const x=left[rand(left.length)],pool=right.filter(r=>r.expression.op===x.expression.op);
 if(!pool.length)return copy(a);
 // Similar syntactic category is only a proposal; full type checking,
 // free-variable resolution and contract validation are mandatory.
 return replaceAt(a,x.path,pool[rand(pool.length)].expression);
}
export function mutateGrammar(g,rand){
 const out=copy(g),edges=out.resources.sentences.flatMap(s=>Object.values(s.graph.nodes).flatMap(n=>n.edges)).filter(e=>e.words.length>1);
 if(!edges.length)return out;
 const e=edges[rand(edges.length)],i=rand(e.words.length);
 if(rand(2)){const j=rand(e.words.length);[e.words[i],e.words[j]]=[e.words[j],e.words[i]];}
 else e.words.splice(i,1);
 return out;
}
export function mutateGenes(genes,rand){
 const out={...genes};
 const values={mode:MODES,filter:FILTERS,maxWords:[3,4,5,6,7,8,9],mapping:MAPPINGS};
 const k=Object.keys(values)[rand(4)];out[k]=values[k][rand(values[k].length)];
 return out;
}
function objectiveList(value){
 const xs=Array.isArray(value)?value:[value];
 if(!xs.length||xs.length>OBJECTIVES.length||new Set(xs).size!==xs.length||xs.some(k=>!OBJECTIVES.includes(k)))throw Error('Invalid quality objectives');
 return [...xs];
}
const scores=row=>[
 ...(row.frameBounds?row.frameBounds.map(r=>r.maxWords):[row.report.bySize[32].maxWords]),
 row.report.bySize[32].totalChars/row.report.bySize[32].n,
 row.report.fuelUsed,
 row.quality.worst.duplicateSentenceFraction,
 row.quality.worst.oneWordFraction,
 ...row.quality.objectives.filter(k=>k!=='compact').map(k=>1-row.quality.objectiveValues[k])
];
function dominates(a,b){const x=scores(a),y=scores(b);return x.every((v,i)=>v<=y[i])&&x.some((v,i)=>v<y[i]);}
const byId=(a,b)=>a.report.id<b.report.id?-1:a.report.id>b.report.id?1:0;
function crowding(front){
 const distances=new Map(front.map(r=>[r,0]));
 if(front.length<=2){for(const r of front)distances.set(r,Infinity);return distances;}
 for(let i=0;i<scores(front[0]).length;i++){
  const sorted=[...front].sort((a,b)=>scores(a)[i]-scores(b)[i]||byId(a,b));
  const lo=scores(sorted[0])[i],hi=scores(sorted.at(-1))[i];
  if(hi===lo)continue;
  distances.set(sorted[0],Infinity);distances.set(sorted.at(-1),Infinity);
  for(let j=1;j<sorted.length-1;j++)distances.set(sorted[j],distances.get(sorted[j])+(scores(sorted[j+1])[i]-scores(sorted[j-1])[i])/(hi-lo));
 }
 return distances;
}
function select(pop,size){
 const remaining=[...pop],selected=[];
 while(remaining.length&&selected.length<size){
  const front=remaining.filter(a=>!remaining.some(b=>b!==a&&dominates(b,a)));
  const distances=crowding(front);
  front.sort((a,b)=>{
   const x=distances.get(a),y=distances.get(b);
   return x===y?byId(a,b):x>y?-1:1;
  });
  selected.push(...front.slice(0,size-selected.length));
  for(const x of front)remaining.splice(remaining.indexOf(x),1);
 }
 return selected;
}
const digest=x=>createHash('sha256').update(x).digest('hex');
const isDigest=x=>typeof x==='string'&&/^[0-9a-f]{64}$/.test(x);
const MAX_GENERATIONS=10000;
const MAX_ARCHIVE=700000;
const MAX_NICHES=2;
function distinct(rows){
 const seen=new Set();return rows.filter(r=>{if(seen.has(r.report.id))return false;seen.add(r.report.id);return true;});
}
function configFor({seed=12345,population=12,samples=1,mode='all',objectives=['cool','coherent'],requireConstruction=false,languagePolicy='reference',tierPolicy=null,constructionSearch=false,proposalFactor=2}={}){
 if(!Number.isSafeInteger(seed)||!Number.isSafeInteger(population)||population<2||population>32||!Number.isSafeInteger(samples)||samples<0||samples>8||!(mode==='all'||MODES.includes(mode))||typeof requireConstruction!=='boolean'||!LANGUAGE_POLICIES.includes(languagePolicy))throw Error('Invalid evolutionary budget');
 if(typeof constructionSearch!=='boolean'||!Number.isSafeInteger(proposalFactor)||proposalFactor<1||proposalFactor>4||constructionSearch&&(!requireConstruction||languagePolicy!=='valency'))throw Error('Invalid constructive search or proposal factor');
 if(tierPolicy!==null){
  if(!tierPolicy||Object.keys(tierPolicy).sort().join(',')!=='digest,every,limit,masked'||!isDigest(tierPolicy.digest)||!Number.isSafeInteger(tierPolicy.every)||tierPolicy.every<1||tierPolicy.every>1000||!Number.isSafeInteger(tierPolicy.limit)||tierPolicy.limit<population||tierPolicy.limit>128||typeof tierPolicy.masked!=='boolean'||!requireConstruction||languagePolicy!=='valency')throw Error('Invalid tier policy; construction-qualified valency search required');
  tierPolicy={...tierPolicy};
 }
 return {seed,population,samples,mode,objectives:objectiveList(objectives),requireConstruction,languagePolicy,tierPolicy,constructionSearch,proposalFactor};
}
function compactEntry(x){return {genome:x.genome,genes:x.genes,operator:x.operator,family:x.family,founderId:x.founderId,parents:x.parents,digest:x.report.id};}
export function createEvolutionSession(options={}){
 const config=configFor(options),{seed,population,samples,mode,objectives:goals,requireConstruction,languagePolicy,tierPolicy,constructionSearch,proposalFactor}=config;
 const training=copy(options.qualityTraining??trainDefaultQuality()),modelDigest=digest(JSON.stringify(training.model));
 const table=training.model.lexicalEvidence??null,pack=training.model.corpusPacks??null;
 if(goals.includes('semanticDistinctiveness')&&!training.model.semantic)throw Error('Semantic distinctiveness requires --semantic-embeddings');
 if(goals.includes('compatibility')&&!training.model.contextual)throw Error('Compatibility objective requires --contextual-model');
 if(training.model.contextual)validateContextualModel(training.model.contextual);
 if(goals.some(k=>LEXICAL_OBJECTIVES.includes(k))&&!table)throw Error('Lexical objectives require --lexical-evidence');
 if(table)validateLexicalEvidence(table);
 if(goals.includes('sensory')&&!Object.values(table.words).some(r=>r.sensory!==null))throw Error('Sensory objective requires actual sensory evidence');
 if(languagePolicy==='valency'&&pack?.schema!=='BFL-corpus-packs/1')throw Error('Valency policy requires --corpus-packs with a v1 manifest');
 const external=constructionSearch?constructiveCatalogue(pack):corpusFounders(pack),catalogue=languagePolicy==='valency'?external:[...founderCatalogue(),...external],FAMILIES=[...new Set(catalogue.map(r=>r.family))];
 if(!catalogue.some(r=>mode==='all'||r.mode===mode))throw Error('No founders for selected mode and language policy');
 const resume=options.resume??null;
 const fixtures=syntheticFixtures(samples,seed^0x51f15e),holdout=syntheticFixtures(samples,seed^0x8f1d);
 const rand=randomSource(resume?.randomState??seed),archive=new Set(),rejections=Object.create(null),history=[],founders=[];
 let pop=[],niches=[],attempts=0,generation=0,busy=false,failed=false,offspring=null;
 const reject=code=>{rejections[code]=(rejections[code]??0)+1;};
 const context={fixtures,model:training.model,goals,requireConstruction,languagePolicy,minChecksumBits:constructionSearch?32:0};
 function qualify(genome,metadata){
  const result=evaluateGenome(genome,context);
  return result.failure?result:{entry:{genome,...metadata,...result}};
 }
 function stage(build,genes,operator,family,founderId=null,parents=[]){
  attempts++;
  try{
   const genome=build(),key=digest(canonicalJSON(genome));
   if(archive.has(key)){if(founderId)founders.push({id:founderId,family,status:'duplicate'});return null;}
   if(archive.size>=MAX_ARCHIVE)throw Error('Archive budget reached');
   archive.add(key);
   return {genome,key,metadata:{genes,operator,family,founderId,parents}};
  }catch(e){
   const code=typeof e.code==='string'?e.code:'candidate-build-or-fitness';reject(code);
   if(founderId)founders.push({id:founderId,family,status:'rejected',code,reason:String(e.message).slice(0,200)});
   return null;
  }
 }
 function accept(job,result){
  const {genome,key,metadata}=job,{family,founderId}=metadata;
  if(result?.failure){
   const failure=result.failure;
   if(typeof failure.code!=='string')throw Error('Invalid candidate evaluation failure');
   reject(failure.code);if(founderId)founders.push({id:founderId,family,status:'rejected',code:failure.code,reason:failure.reason});return;
  }
  if(result?.report?.status!=='tested'||result.report.id!==key||!result.quality)throw Error('Candidate evaluator returned a mismatched result');
  const entry={genome,...metadata,...result};
  pop.push(entry);
  if(founderId)founders.push({id:founderId,family,status:'tested',digest:entry.report.id,bySize:entry.report.bySize,language:entry.language,quality:entry.quality,...(entry.frameBounds?{frameBounds:entry.frameBounds}:{})});
 }
 function assess(...args){
  const job=stage(...args);if(job)accept(job,evaluateGenome(job.genome,context));
 }
 function updateNiches(candidates){
  const pool=distinct([...niches,...candidates]);
  niches=FAMILIES.flatMap(f=>select(pool.filter(x=>x.family===f),MAX_NICHES));
 }
 if(resume){
  if(resume.schema!=='BFL-checkpoint/1'||canonicalJSON(resume.config)!==canonicalJSON(config)||resume.modelDigest!==modelDigest||!Number.isInteger(resume.randomState)||resume.randomState<0||resume.randomState>0xffffffff||!Number.isInteger(resume.generation)||resume.generation<0||resume.generation>MAX_GENERATIONS||!Number.isSafeInteger(resume.attempts)||resume.attempts<0)throw Error('Checkpoint configuration/model mismatch or invalid state');
  if(!Array.isArray(resume.archive)||resume.archive.length>MAX_ARCHIVE||resume.archive.some(x=>!isDigest(x))||new Set(resume.archive).size!==resume.archive.length||resume.attempts<resume.archive.length)throw Error('Invalid checkpoint archive');
  if(!Array.isArray(resume.population)||resume.population.length>Math.max(population,catalogue.length)||!Array.isArray(resume.niches)||resume.niches.length>FAMILIES.length*MAX_NICHES||!Array.isArray(resume.history)||resume.history.length!==resume.generation||!Array.isArray(resume.founders)||resume.founders.length>catalogue.length||!resume.rejections||typeof resume.rejections!=='object'||Array.isArray(resume.rejections)||Object.values(resume.rejections).some(n=>!Number.isSafeInteger(n)||n<0))throw Error('Invalid checkpoint records');
  generation=resume.generation;attempts=resume.attempts;resume.archive.forEach(x=>archive.add(x));
  Object.assign(rejections,resume.rejections);history.push(...copy(resume.history));founders.push(...copy(resume.founders));
  const validated=new Map();
  function restore(row){
   if(!row||!isDigest(row.digest)||!archive.has(row.digest)||!FAMILIES.includes(row.family)||typeof row.operator!=='string'||!(row.founderId===null||typeof row.founderId==='string')||!Array.isArray(row.parents)||row.parents.some(x=>!isDigest(x))||digest(canonicalJSON(row.genome))!==row.digest)throw Error('Invalid checkpoint candidate');
   const key=row.digest;
   if(validated.has(key)){
    const old=validated.get(key);
    if(canonicalJSON(compactEntry(old))!==canonicalJSON(row))throw Error('Conflicting checkpoint lineage');
    return old;
   }
   // Recompute all active scores and re-run mandatory tests; do not trust
   // serialized fitness or historical approval records.
   const {entry,failure}=qualify(copy(row.genome),{genes:copy(row.genes),operator:row.operator,family:row.family,founderId:row.founderId,parents:copy(row.parents)});
   if(failure||entry.report.id!==key)throw Error('Checkpoint candidate failed validation: '+(failure?.code??'digest'));
   validated.set(key,entry);return entry;
  }
  pop=resume.population.map(restore);niches=resume.niches.map(restore);
  if(distinct(pop).length!==pop.length||distinct(niches).length!==niches.length||FAMILIES.some(f=>niches.filter(x=>x.family===f).length>MAX_NICHES))throw Error('Duplicate or oversized checkpoint population');
 }else{
  for(const row of catalogue)if(mode==='all'||row.mode===mode)assess(row.build,row.genes,'founder',row.family,row.id);
  updateNiches(pop);
 }
 function requireIdle(){if(failed)throw Error('Session failed; resume from the last committed checkpoint');if(busy)throw Error('Generation evaluation in progress');}
 function prepareGeneration(){
  requireIdle();
  if(generation>=MAX_GENERATIONS)throw Error('Maximum generations reached');
  const parents=distinct([...pop,...niches]);
  if(!parents.length)return null;
  busy=true;pop=[...parents];offspring={proposals:population*proposalFactor,staged:0,qualified:0};
  const jobs=[];
  const enqueue=(...args)=>{const job=stage(...args);if(job)jobs.push(job);};
  const families=[...new Set(parents.map(p=>p.family))];
  for(let i=0;i<population*proposalFactor;i++){
   const lineage=families[(i+generation)%families.length],pool=parents.filter(p=>p.family===lineage);
   const a=pool[rand(pool.length)],b=parents[rand(parents.length)],op=rand(constructionSearch?7:9),ids=[a.report.id,b.report.id];
   if(constructionSearch){
    if(op===0)enqueue(()=>switchConstruction(a.genome,rand),null,'construction-switch',a.family,null,ids);
    else if(op===1)enqueue(()=>rotateWordRanks(a.genome,rand),null,'rank-rotation',a.family,null,ids);
    else if(op===2)enqueue(()=>pruneWordRanks(a.genome,rand),null,'rank-pruning',a.family,null,ids);
    else if(op===3)enqueue(()=>mutateGrammar(a.genome,rand),null,'grammar-mutation',a.family,null,ids);
    else if(op===4)enqueue(()=>mutateReferenceLanguage(a.genome,rand,pack),null,'reference-language-mutation',a.family,null,ids);
    else if(op===5)enqueue(()=>changeWordBudget(a.genome,rand),null,'word-budget-mutation',a.family,null,ids);
    else enqueue(()=>crossoverResources(a.genome,b.genome,rand),null,'resource-crossover',a.family,null,ids);
   }else if(op===0&&a.genes){
    const genes=mutateGenes(a.genes,rand);
    if(mode!=='all')genes.mode=mode;
    enqueue(()=>makeSeed(genes),genes,'linked-gene-mutation',a.family,null,ids);
   }else if(op===1)enqueue(()=>mutateGrammar(a.genome,rand),null,'grammar-mutation',a.family,null,ids);
   else if(op===2)enqueue(()=>mutateAST(a.genome,rand),null,'ast-mutation',a.family,null,ids);
   else if(op===3)enqueue(()=>typedCrossover(a.genome,b.genome,rand),null,'typed-crossover',a.family,null,ids);
   else if(op===4)enqueue(()=>growAST(a.genome,rand),null,'expression-growth',a.family,null,ids);
   else if(op===5)enqueue(()=>growFunction(a.genome,rand),null,'function-growth',a.family,null,ids);
   else if(op===6)enqueue(()=>languagePolicy!=='open'?mutateReferenceLanguage(a.genome,rand,pack):mutateStructure(a.genome,rand),null,languagePolicy!=='open'?'reference-language-mutation':'structure-mutation',a.family,null,ids);
   else if(op===7)enqueue(()=>crossoverResources(a.genome,b.genome,rand),null,'resource-crossover',a.family,null,ids);
   else enqueue(()=>mutateStoryStructure(a.genome,rand),null,'story-structure-mutation',a.family,null,ids);
  }
  return jobs;
 }
 function acceptBatch(jobs,results){
  if(!Array.isArray(results)||results.length!==jobs.length)throw Error('Incomplete candidate evaluation batch');
  offspring.staged=jobs.length;
  const before=pop.length;jobs.forEach((job,i)=>accept(job,results[i]));offspring.qualified=pop.length-before;
 }
 function completeGeneration(selected,tier=null){
  // Preserve cheap lineage representatives independently. Never mix
  // expensive and cheap scores on the same Pareto front.
  updateNiches(pop);pop=selected;generation++;
  history.push({generation,survivors:pop.length,families:[...new Set(pop.map(x=>x.family))],nicheFamilies:[...new Set(niches.map(x=>x.family))],attempts,rejections:{...rejections},offspring:{...offspring},...(tier?{tier}:{})});
  busy=false;offspring=null;return true;
 }
 function commitGeneration(jobs,results){
  acceptBatch(jobs,results);return completeGeneration(select(pop,population));
 }
 async function commitTierGeneration(jobs,results,rescore){
  acceptBatch(jobs,results);
  if((generation+1)%tierPolicy.every!==0)return completeGeneration(select(pop,population));
  const cheap=select(pop,population),shortlist=select(pop,tierPolicy.limit);
  // Only the trusted host receives these already validated, public-genome
  // candidates. No candidate AST can call or observe the external scorer.
  const response=await rescore(copy(shortlist.map(r=>({id:r.report.id,genome:r.genome}))),copy(fixtures));
  if(!Array.isArray(response)||response.length!==shortlist.length)throw Error('Incomplete tier evaluation batch');
  const byKey=new Map(),keys=new Set(shortlist.map(r=>r.report.id));
  const inUnit=x=>typeof x==='number'&&Number.isFinite(x)&&x>=0&&x<=1;
  for(const row of response){
   if(!row||!keys.has(row.id)||byKey.has(row.id)||!row.scores||Object.keys(row.scores).sort().join(',')!==[...CRITERIA].sort().join(',')||CRITERIA.some(k=>!inUnit(row.scores[k]))||tierPolicy.masked&&(!inUnit(row.maskedCompatibility)||!inUnit(row.maskedCoverage)))throw Error('Invalid tier evaluation result');
   byKey.set(row.id,row);
  }
  const reranked=shortlist.map(entry=>{
   const stage=byKey.get(entry.report.id),q=entry.quality,scores={...q.scores,...stage.scores};
   const objectives=[...q.objectives],objectiveValues={...q.objectiveValues};
   for(const k of objectives)if(CRITERIA.includes(k)||k==='balanced')objectiveValues[k]=objectiveValue(scores,k);
   if(tierPolicy.masked){objectives.push('masked-compatibility');objectiveValues['masked-compatibility']=stage.maskedCompatibility;}
   return {...entry,quality:{...q,scores,objectives,objectiveValues}};
  });
  const selectedKeys=select(reranked,population).map(r=>r.report.id),originals=new Map(shortlist.map(r=>[r.report.id,r]));
  const selected=selectedKeys.map(k=>originals.get(k));
  const cheapKeys=new Set(cheap.map(r=>r.report.id));
  return completeGeneration(selected,{shortlisted:shortlist.length,selected:selectedKeys,changed:selectedKeys.filter(k=>!cheapKeys.has(k)).length,
   ...(tierPolicy.masked?{meanMaskedCoverage:response.reduce((sum,r)=>sum+r.maskedCoverage,0)/response.length}:{})});
 }
 function step(){
  requireIdle();if(tierPolicy)throw Error('Tier policy requires stepTiered');
  try{
   const jobs=prepareGeneration();if(jobs===null)return false;
   return commitGeneration(jobs,jobs.map(j=>evaluateGenome(j.genome,context)));
  }catch(error){if(busy)failed=true;busy=false;throw error;}
 }
 async function stepParallel(evaluateBatch){
  requireIdle();if(tierPolicy)throw Error('Tier policy requires stepTiered');if(typeof evaluateBatch!=='function')throw Error('Missing parallel evaluator');
  try{
   const jobs=prepareGeneration();if(jobs===null)return false;
   const results=jobs.length?await evaluateBatch(jobs.map(j=>j.genome),copy(context)):[];
   return commitGeneration(jobs,results);
  }catch(error){if(busy)failed=true;busy=false;throw error;}
 }
 async function stepTiered(evaluateBatch,rescore){
  requireIdle();
  if(!tierPolicy||typeof rescore!=='function'||!(evaluateBatch===null||typeof evaluateBatch==='function'))throw Error('Missing tier policy or evaluator');
  try{
   const jobs=prepareGeneration();if(jobs===null)return false;
   const results=evaluateBatch&&jobs.length?await evaluateBatch(jobs.map(j=>j.genome),copy(context)):jobs.map(j=>evaluateGenome(j.genome,context));
   return await commitTierGeneration(jobs,results,rescore);
  }catch(error){if(busy)failed=true;busy=false;throw error;}
 }
 function snapshot(){
  requireIdle();return copy({schema:'BFL-checkpoint/1',config,modelDigest,randomState:rand.snapshot(),generation,attempts,archive:[...archive],rejections,history,founders,population:pop.map(compactEntry),niches:niches.map(compactEntry)});
 }
 function finish(){
  requireIdle();const frontier=pop.filter(a=>!pop.some(b=>b!==a&&dominates(b,a))),evaluated=new Map();
  function held(x){
   if(!evaluated.has(x.report.id)){
    const held=evaluateGenome(x.genome,{...context,fixtures:holdout});
    const validation=held.failure?{...held.failure,status:'rejected'}:held.report;
    evaluated.set(x.report.id,{...x,holdout:validation,heldOutLanguage:held.language??null,heldOutQuality:held.quality??null,construction:verifyConstruction(x.genome)});
   }
   return evaluated.get(x.report.id);
  }
  const finalists=frontier.map(held).filter(x=>x.holdout.status==='tested');
  const lineageFinalists=niches.map(held).filter(x=>x.holdout.status==='tested');
  const tierSurvivors=tierPolicy?pop.map(held).filter(x=>x.holdout.status==='tested'):null;
  const holdoutRejections=[...evaluated.values()].filter(x=>x.holdout.status!=='tested').map(x=>({id:x.report.id,reason:x.holdout}));
  return copy({schema:'BFL-evolution/2',seed,mode,objectives:goals,requireConstruction,languagePolicy,constructionSearch,proposalFactor,generation,attempts,unique:archive.size,rejections:{...rejections},founders:copy(founders),history:copy(history),finalists,lineageFinalists,holdoutRejections,...(tierPolicy?{tierPolicy,tierSurvivors}:{}),
   qualityTraining:{datasetSha256:training.datasetSha256??null,modelDigest,evaluation:training.evaluation,training:training.model.training},
   warning:'Tested, not certified. Sample maxima are not exact capacity bounds. Quality scores are learned proxies, not human preference/recall. Arbitrary AST operators can change error-detection strength; no promotion to a production standard.'});
 }
 function progress(){requireIdle();return {generation,attempts,unique:archive.size,population:pop.length,niches:niches.length,families:[...new Set(niches.map(x=>x.family))],rejections:{...rejections}};}
 return Object.freeze({step,stepParallel,stepTiered,snapshot,finish,progress});
}
export function restoreEvolutionSession(checkpoint,{qualityTraining=null}={}){
 if(!checkpoint||typeof checkpoint!=='object'||!checkpoint.config)throw Error('Invalid checkpoint');
 return createEvolutionSession({...checkpoint.config,qualityTraining,resume:checkpoint});
}
export function evolve({generations=3,...options}={}){
 if(!Number.isSafeInteger(generations)||generations<1||generations>MAX_GENERATIONS)throw Error('Invalid generation count');
 const session=createEvolutionSession(options);
 while(session.progress().generation<generations&&session.step()){}
 return session.finish();
}
