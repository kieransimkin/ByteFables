// Exploratory grammar-constrained lexical similarity, NOT paraphrase equivalence.
import {validateSemanticEmbeddings} from './semantic-quality-features.mjs';
export const SEMANTIC_DISTINCTIVENESS='semanticDistinctiveness';

export function createSemanticDistinctivenessScorer(genome,evidence){
 validateSemanticEmbeddings(evidence);
 const vectors=new Map();
 function vector(w){
  if(!vectors.has(w)){
   const v=Object.hasOwn(evidence.vectors,w)?evidence.vectors[w]:null;
   const norm=v?Math.sqrt(v.reduce((s,x)=>s+x*x,0)):0;
   vectors.set(w,v?Float64Array.from(v,x=>x/norm):null);
  }
  return vectors.get(w);
 }
 function cosine(a,b){
  let dot=0;
  for(let i=0;i<64;i++)dot+=a[i]*b[i];
  return Math.max(0,Math.min(1,dot));
 }
 const graphs=genome.resources.sentences.map(({graph})=>({
  start:graph.start,nodes:new Map(Object.entries(graph.nodes).map(([id,n])=>[id,{
   accept:n.accept,edges:n.edges.map(e=>({to:e.to,words:[...e.words]})),
   next:new Map(n.edges.flatMap(e=>e.words.map(w=>[w,e.to])))
  }]))
 }));
 function walk(g,state,ws){
  for(const w of ws){state=g.nodes.get(state)?.next.get(w);if(state===undefined)return undefined;}
  return state;
 }
 function accepts(g,words){
  const end=walk(g,g.start,words);
  return end!==undefined&&g.nodes.get(end).accept;
 }
 // The full original and substituted clause must be accepted by the same
 // graph. This is a clause-language overapproximation, not proof of a
 // reachable whole-story frame. Never compare an arbitrary dictionary word.
 function alternatives(words,index){
  if(!Array.isArray(words)||!Number.isInteger(index)||index<0||index>=words.length)throw Error('Invalid slot');
  const out=new Set();
  for(const g of graphs){
   if(!accepts(g,words))continue;
   const before=walk(g,g.start,words.slice(0,index));
   for(const edge of g.nodes.get(before).edges){
    const after=walk(g,edge.to,words.slice(index+1));
    if(after===undefined||!g.nodes.get(after).accept)continue;
    for(const w of edge.words)if(w!==words[index])out.add(w);
   }
  }
  return out;
 }
 function score(text){
  const clauses=text.split('.').map(s=>s.toLowerCase().match(/[a-z]+/g)??[]).filter(w=>w.length);
  const n=clauses.reduce((sum,w)=>sum+w.length,0);
  if(!n||n>1024)throw Error('Invalid semantic distinctiveness story size');
  let score=0,covered=0,complete=0,nearest=0,knownNearest=0,confusable=0,alternativesTotal=0,alternativesKnown=0,fixed=0,unparsed=0;
  for(const words of clauses){
   if(!graphs.some(g=>accepts(g,words))){
    unparsed+=words.length;continue;
   }
   for(let i=0;i<words.length;i++){
    const w=words[i],alts=alternatives(words,i);
    alternativesTotal+=alts.size;
    let known=0,max=0;
    const v=vector(w);
    for(const a of alts){
     const u=vector(a);
     if(u){known++;if(v)max=Math.max(max,cosine(v,u));}
    }
    alternativesKnown+=known;
    if(!alts.size)fixed++;
    if(!v)continue;
    covered++;
    if(known===alts.size)complete++;
    if(known){nearest+=max;knownNearest++;if(max>=.8)confusable++;}
    // Conservative coverage discount; fixed slots are reported explicitly
    // because this proxy can favor reduced lexical capacity.
    const coverage=alts.size?known/alts.size:1;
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
