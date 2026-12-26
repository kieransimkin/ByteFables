// Deterministic evolutionary search over functional ASTs and linked grammar genes.
// Search and validation use public synthetic inputs only.
import { canonicalJSON } from './functional-ir.mjs';
import { validateCandidate, syntheticFixtures } from './functional-genome.mjs';
import { makeSeed, MODES, FILTERS, MAPPINGS } from './functional-seeds.mjs';
import { typedCrossover, growAST, growFunction, mutateStructure, crossoverResources } from './functional-genetics.mjs';
import { verifyConstruction } from './functional-certificate.mjs';
import { founderCatalogue } from './functional-founders.mjs';
import { trainDefaultQuality, scoreGenomeQuality } from './quality-fitness.mjs';
import { OBJECTIVES } from './quality-model.mjs';
export function randomSource(seed){
 let state=seed>>>0;
 return n=>{if(!Number.isSafeInteger(n)||n<1)throw Error('Invalid random range');state=(Math.imul(state,1664525)+1013904223)>>>0;return state%n;};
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
 row.report.bySize[32].maxWords,
 row.report.bySize[32].totalChars/row.report.bySize[32].n,
 row.report.fuelUsed,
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
export function evolve({seed=12345,generations=3,population=12,samples=1,mode='all',objectives=['cool','coherent'],qualityTraining=null,requireConstruction=false}={}){
 if(!Number.isSafeInteger(seed)||!Number.isSafeInteger(generations)||generations<1||generations>32||!Number.isSafeInteger(population)||population<2||population>32||!Number.isSafeInteger(samples)||samples<0||samples>8||!(mode==='all'||MODES.includes(mode))||typeof requireConstruction!=='boolean')throw Error('Invalid evolutionary budget');
 const goals=objectiveList(objectives),training=qualityTraining??trainDefaultQuality();
 const rand=randomSource(seed),fixtures=syntheticFixtures(samples,seed^0x51f15e),holdout=syntheticFixtures(samples,seed^0x8f1d);
 const archive=new Map(),rejections={},history=[],founders=[];let pop=[],attempts=0;
 const reject=(code)=>{rejections[code]=(rejections[code]??0)+1;};
 function assess(build,genes,operator,family,founderId=null,parents=[]){
  attempts++;
  try{
   const genome=build(),key=canonicalJSON(genome);
   if(archive.has(key)){if(founderId)founders.push({id:founderId,family,status:'duplicate'});return;}
   const report=validateCandidate(genome,{fixtures});
   archive.set(key,report.status);
   if(report.status!=='tested'){
    reject(report.code);if(founderId)founders.push({id:founderId,family,status:'rejected',code:report.code,reason:report.reason});return;
   }
   // Correctness first, then optional known-construction requirement, then quality.
   const construction=requireConstruction?verifyConstruction(genome):null;
   if(requireConstruction&&construction.status!=='construction-verified'){
    reject('unproved');if(founderId)founders.push({id:founderId,family,status:'unproved',reason:construction.reason});return;
   }
   const quality=scoreGenomeQuality(genome,training.model,fixtures,goals);
   const entry={genome,genes,operator,family,founderId,parents,report,quality};
   pop.push(entry);
   if(founderId)founders.push({id:founderId,family,status:'tested',digest:report.id,bySize:report.bySize,quality});
  }catch(e){
   const code=typeof e.code==='string'?e.code:'candidate-build-or-fitness';reject(code);
   if(founderId)founders.push({id:founderId,family,status:'rejected',code,reason:String(e.message).slice(0,200)});
  }
 }
 for(const row of founderCatalogue())if(mode==='all'||row.mode===mode)assess(row.build,row.genes,'founder',row.family,row.id);
 for(let g=0;g<generations;g++){
  // Every surviving founder is eligible in the first generation. Preserve
  // independent algorithms rather than truncating by word count before mating.
  const parents=g===0?[...pop]:select(pop,population);
  if(!parents.length)break;
  pop=[...parents];
  const families=[...new Set(parents.map(p=>p.family))];
  for(let i=0;i<population*2;i++){
   const lineage=families[i%families.length],pool=parents.filter(p=>p.family===lineage);
   const a=pool[rand(pool.length)],b=parents[rand(parents.length)],op=rand(8),ids=[a.report.id,b.report.id];
   if(op===0&&a.genes){
    const genes=mutateGenes(a.genes,rand);
    if(mode!=='all')genes.mode=mode;
    assess(()=>makeSeed(genes),genes,'linked-gene-mutation',a.family,null,ids);
   }else if(op===1)assess(()=>mutateGrammar(a.genome,rand),null,'grammar-mutation',a.family,null,ids);
   else if(op===2)assess(()=>mutateAST(a.genome,rand),null,'ast-mutation',a.family,null,ids);
   else if(op===3)assess(()=>typedCrossover(a.genome,b.genome,rand),null,'typed-crossover',a.family,null,ids);
   else if(op===4)assess(()=>growAST(a.genome,rand),null,'expression-growth',a.family,null,ids);
   else if(op===5)assess(()=>growFunction(a.genome,rand),null,'function-growth',a.family,null,ids);
   else if(op===6)assess(()=>mutateStructure(a.genome,rand),null,'structure-mutation',a.family,null,ids);
   else assess(()=>crossoverResources(a.genome,b.genome,rand),null,'resource-crossover',a.family,null,ids);
  }
  pop=select(pop,population);
  history.push({generation:g+1,survivors:pop.length,families:[...new Set(pop.map(x=>x.family))],attempts,rejections:{...rejections}});
 }
 const frontier=pop.filter(a=>!pop.some(b=>b!==a&&dominates(b,a)));
 const evaluated=frontier.map(x=>{
  const held=validateCandidate(x.genome,{fixtures:holdout});
  return {...x,holdout:held,heldOutQuality:held.status==='tested'?scoreGenomeQuality(x.genome,training.model,holdout,goals):null,construction:verifyConstruction(x.genome)};
 });
 const finalists=evaluated.filter(x=>x.holdout.status==='tested');
 const holdoutRejections=evaluated.filter(x=>x.holdout.status!=='tested').map(x=>({id:x.report.id,reason:x.holdout}));
 return {schema:'BFL-evolution/1',seed,mode,objectives:goals,requireConstruction,attempts,unique:archive.size,rejections,founders,history,finalists,holdoutRejections,
  qualityTraining:{datasetSha256:training.datasetSha256??null,evaluation:training.evaluation,training:training.model.training},
  warning:'Tested, not certified. Sample maxima are not exact capacity bounds. Quality scores are learned proxies, not human preference/recall. Arbitrary AST operators can change error-detection strength; no promotion to a production standard.'};
}
