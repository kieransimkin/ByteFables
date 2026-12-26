// Deterministic evolutionary search over functional ASTs and linked grammar genes.
// Search and validation use public synthetic inputs only.
import { canonicalJSON } from './functional-ir.mjs';
import { validateCandidate, syntheticFixtures } from './functional-genome.mjs';
import { makeSeed, MODES, FILTERS, MAPPINGS } from './functional-seeds.mjs';
import { typedCrossover, growAST, growFunction, mutateStructure, crossoverResources } from './functional-genetics.mjs';
import { verifyConstruction } from './functional-certificate.mjs';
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
const scores=r=>[r.bySize[32].maxWords,r.bySize[32].totalChars/r.bySize[32].n,r.fuelUsed];
function dominates(a,b){const x=scores(a.report),y=scores(b.report);return x.every((v,i)=>v<=y[i])&&x.some((v,i)=>v<y[i]);}
function select(pop,size){
 const remaining=[...pop],selected=[];
 while(remaining.length&&selected.length<size){
  const frontier=remaining.filter(a=>!remaining.some(b=>b!==a&&dominates(b,a)));
  // Deterministic crowding-free tie break. A research baseline, not NSGA-II.
  frontier.sort((a,b)=>{const x=scores(a.report),y=scores(b.report);for(let i=0;i<x.length;i++)if(x[i]!==y[i])return x[i]-y[i];return a.report.id<b.report.id?-1:a.report.id>b.report.id?1:0;});
  selected.push(...frontier.slice(0,size-selected.length));
  for(const x of frontier)remaining.splice(remaining.indexOf(x),1);
 }
 return selected;
}
export function evolve({seed=12345,generations=3,population=6,samples=1,mode='absurd'}={}){
 if(!Number.isSafeInteger(seed)||!Number.isSafeInteger(generations)||generations<1||generations>32||!Number.isSafeInteger(population)||population<2||population>32||!Number.isSafeInteger(samples)||samples<0||samples>8||!MODES.includes(mode))throw Error('Invalid evolutionary budget');
 const rand=randomSource(seed),fixtures=syntheticFixtures(samples,seed^0x51f15e),holdout=syntheticFixtures(samples,seed^0x8f1d);
 const archive=new Map(),rejections={},history=[];let pop=[],attempts=0;
 function assess(genome,genes,operator){
  attempts++;const key=canonicalJSON(genome);
  if(archive.has(key))return;
  const report=validateCandidate(genome,{fixtures});
  archive.set(key,report.status);
  if(report.status!=='tested'){rejections[report.code]=(rejections[report.code]??0)+1;return;}
  pop.push({genome,genes,operator,report});
 }
 // Keep a fixed 32-bit checksum policy for linked seed mutations; arbitrary
 // AST mutations are not proven to preserve that policy. Report separately.
 for(const mapping of MAPPINGS){const genes={mode,filter:'conditional',maxWords:9,mapping,checkBytes:4};assess(makeSeed(genes),genes,'seed');}
 for(let g=0;g<generations;g++){
  const parents=select(pop,population);
  if(!parents.length)break;
  pop=[...parents];
  for(let i=0;i<population*2;i++){
   const a=parents[rand(parents.length)],b=parents[rand(parents.length)],op=rand(8);
   if(op===0&&a.genes){
    const genes=mutateGenes(a.genes,rand);
    // Mode is fixed by this run's objective. Explicit runs compare modes.
    genes.mode=mode;assess(makeSeed(genes),genes,'linked-gene-mutation');
   }else if(op===1)assess(mutateGrammar(a.genome,rand),null,'grammar-mutation');
   else if(op===2)assess(mutateAST(a.genome,rand),null,'ast-mutation');
   else if(op===3)assess(typedCrossover(a.genome,b.genome,rand),null,'typed-crossover');
   else if(op===4)assess(growAST(a.genome,rand),null,'expression-growth');
   else if(op===5)assess(growFunction(a.genome,rand),null,'function-growth');
   else if(op===6)assess(mutateStructure(a.genome,rand),null,'structure-mutation');
   else assess(crossoverResources(a.genome,b.genome,rand),null,'resource-crossover');
  }
  pop=select(pop,population);
  history.push({generation:g+1,survivors:pop.length,attempts,rejections:{...rejections}});
 }
 const frontier=pop.filter(a=>!pop.some(b=>b!==a&&dominates(b,a)));
 const evaluated=frontier.map(x=>({...x,holdout:validateCandidate(x.genome,{fixtures:holdout}),construction:verifyConstruction(x.genome)}));
 const finalists=evaluated.filter(x=>x.holdout.status==='tested');
 const holdoutRejections=evaluated.filter(x=>x.holdout.status!=='tested').map(x=>({id:x.report.id,reason:x.holdout}));
 return {schema:'BFL-evolution/0',seed,mode,attempts,unique:archive.size,rejections,history,finalists,holdoutRejections,
  warning:'Tested, not certified. Sample maxima are not exact capacity bounds. Arbitrary AST operators can change error-detection strength; no promotion to a production standard.'};
}
