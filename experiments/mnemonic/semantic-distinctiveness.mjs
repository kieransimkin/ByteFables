// Exploratory grammar-constrained lexical similarity, NOT paraphrase equivalence.
import {validateSemanticEmbeddings} from './semantic-quality-features.mjs';
export const SEMANTIC_DISTINCTIVENESS='semanticDistinctiveness';

// Opt-in workspace snapshots validated evidence and shares only exactly equal
// ordered context vocabularies. No cross-grammar parser/path state is shared.
const MAX_CONTEXTS=256,MAX_WORD_REFERENCES=262144;
function contextCache(){
 const contexts=new Map();let cachedWords=0;
 return {
  get:key=>contexts.get(key),
  put(key,ctx){
   if(contexts.has(key)||ctx.members.size>MAX_WORD_REFERENCES)return;
   while(contexts.size>=MAX_CONTEXTS||cachedWords+ctx.members.size>MAX_WORD_REFERENCES){
    const oldest=contexts.keys().next().value;
    cachedWords-=contexts.get(oldest).members.size;contexts.delete(oldest);
   }
   contexts.set(key,ctx);cachedWords+=ctx.members.size;
  },
  stats:()=>({contexts:contexts.size,wordReferences:cachedWords})
 };
}
function vectorLookup(evidence,snapshot=false){
 validateSemanticEmbeddings(evidence);
 const vectors=new Map();
 const normalize=v=>{const norm=Math.sqrt(v.reduce((s,x)=>s+x*x,0));return Float64Array.from(v,x=>x/norm);};
 if(snapshot){
  // Normalize into independent arrays, so caller mutations cannot invalidate cached scores.
  for(const [w,v] of Object.entries(evidence.vectors))vectors.set(w,normalize(v));
  return w=>vectors.get(w)??null;
 }
 return w=>{
  if(!vectors.has(w))vectors.set(w,Object.hasOwn(evidence.vectors,w)?normalize(evidence.vectors[w]):null);
  return vectors.get(w);
 };
}
export function createSemanticDistinctivenessWorkspace(evidence){
 const vector=vectorLookup(evidence,true),shared=contextCache();let hits=0,misses=0;
 return Object.freeze({
  scorer:genome=>buildScorer(genome,vector,(members,make)=>{
   // JSON encodes the exact ordered member sequence without a digest collision.
   const key=JSON.stringify([...members]);
   const found=shared.get(key);
   if(found){hits++;return found;}
   misses++;const ctx=make();shared.put(key,ctx);return ctx;
  }),
  stats:()=>Object.freeze({...shared.stats(),hits,misses})
 });
}
export function createSemanticDistinctivenessScorer(genome,evidence){
 return buildScorer(genome,vectorLookup(evidence));
}
function buildScorer(genome,vector,shareContext=null){
 function cosine(a,b){
  let dot=0;
  for(let i=0;i<64;i++)dot+=a[i]*b[i];
  return Math.max(0,Math.min(1,dot));
 }
 let edgeId=0;
 const graphs=genome.resources.sentences.map(({graph})=>({
  start:graph.start,nodes:new Map(Object.entries(graph.nodes).map(([id,n])=>[id,{
   accept:n.accept,edges:n.edges.map(e=>({id:edgeId++,to:e.to,words:[...e.words]})),
   next:new Map(n.edges.flatMap(e=>e.words.map(w=>[w,e.to])))
  }]))
 }));
 function walk(g,state,ws){
  for(const w of ws){state=g.nodes.get(state)?.next.get(w);if(state===undefined)return undefined;}
  return state;
 }
 // Resolve each accepted graph's original path once per clause.
 function acceptedPaths(words){
  const paths=[];
  for(const g of graphs){
   let state=g.start;const nodes=[];
   for(const w of words){
    const node=g.nodes.get(state);if(!node){state=undefined;break;}
    nodes.push(node);state=node.next.get(w);if(state===undefined)break;
   }
   if(state!==undefined&&g.nodes.get(state).accept)paths.push({g,nodes});
  }
  return paths;
 }
 // The cache is scoped to this immutable grammar/evidence scorer. Context
 // identity is the ordered list of edges accepting the substituted suffix.
 // Bound both context count and vocabulary references; evict oldest entries.
 const contexts=contextCache();
 function context(paths,words,index){
  const edges=[],suffix=words.slice(index+1);
  for(const {g,nodes} of paths)for(const edge of nodes[index].edges){
   const after=walk(g,edge.to,suffix);
   if(after!==undefined&&g.nodes.get(after).accept)edges.push(edge);
  }
  const key=edges.map(e=>e.id).join(',');
  const found=contexts.get(key);if(found)return found;
  const members=new Set();
  for(const edge of edges)for(const w of edge.words)members.add(w);
  const make=()=>({members,known:[...members].map(vector).filter(v=>v!==null),maxByWord:new Map()});
  const ctx=shareContext?shareContext(members,make):make();
  contexts.put(key,ctx);return ctx;
 }
 // The original and substituted clause must be accepted by the same graph.
 // Public callers receive a fresh set, never a mutable cached collection.
 function alternatives(words,index){
  if(!Array.isArray(words)||!Number.isInteger(index)||index<0||index>=words.length)throw Error('Invalid slot');
  const ctx=context(acceptedPaths(words),words,index),out=new Set(ctx.members);
  out.delete(words[index]);return out;
 }
 function slot(ctx,w){
  const included=ctx.members.has(w),v=vector(w);
  const count=ctx.members.size-Number(included),known=ctx.known.length-Number(included&&v!==null);
  let max=0;
  if(v){
   if(ctx.maxByWord.has(w))max=ctx.maxByWord.get(w);
   else{
    for(const u of ctx.known)if(u!==v)max=Math.max(max,cosine(v,u));
    // Only cache members, so each context's risk entries are bounded by
    // the same vocabulary reference budget as its member set.
    if(included)ctx.maxByWord.set(w,max);
   }
  }
  return {count,known,max,v};
 }
 function score(text){
  const clauses=text.split('.').map(s=>s.toLowerCase().match(/[a-z]+/g)??[]).filter(w=>w.length);
  const n=clauses.reduce((sum,w)=>sum+w.length,0);
  if(!n||n>1024)throw Error('Invalid semantic distinctiveness story size');
  let score=0,covered=0,complete=0,nearest=0,knownNearest=0,confusable=0,alternativesTotal=0,alternativesKnown=0,fixed=0,unparsed=0;
  for(const words of clauses){
   const paths=acceptedPaths(words);
   if(!paths.length){
    unparsed+=words.length;continue;
   }
   for(let i=0;i<words.length;i++){
    const {count,known,max,v}=slot(context(paths,words,i),words[i]);
    alternativesTotal+=count;
    alternativesKnown+=known;
    if(!count)fixed++;
    if(!v)continue;
    covered++;
    if(known===count)complete++;
    if(known){nearest+=max;knownNearest++;if(max>=.8)confusable++;}
    // Conservative coverage discount; fixed slots are reported explicitly
    // because this proxy can favor reduced lexical capacity.
    const coverage=count?known/count:1;
    score+=coverage*(1-max);
   }
  }
  return {semanticDistinctiveness:score/n,semanticTokenCoverage:covered/n,
   completeSlotCoverage:complete/n,alternativeCoverage:alternativesTotal?alternativesKnown/alternativesTotal:1,
   meanNearestSimilarity:knownNearest?nearest/knownNearest:0,highSimilarityFraction:confusable/n,
   fixedSlotFraction:fixed/n,unparsedFraction:unparsed/n};
 }
 return Object.freeze({score,alternatives});
}
