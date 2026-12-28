// Bounded within-edge mutation: never remove a word from unrelated edges.
import assert from 'node:assert/strict';
import {validateSemanticEmbeddings} from './semantic-quality-features.mjs';
const PAIRS=16;
const edges=g=>g.resources.sentences.flatMap((s,sentence)=>Object.entries(s.graph.nodes).flatMap(([node,n])=>n.edges.map((edge,index)=>({sentence,node,index,edge}))));
const draw=(rng,n)=>{const i=rng(n);assert.ok(Number.isSafeInteger(i)&&i>=0&&i<n);return i;};
function similarity(table,a,b){
 const u=Object.hasOwn(table.vectors,a)?table.vectors[a]:null,v=Object.hasOwn(table.vectors,b)?table.vectors[b]:null;
 if(!u||!v)return null;
 let ab=0,aa=0,bb=0;for(let i=0;i<64;i++){ab+=u[i]*v[i];aa+=u[i]*u[i];bb+=v[i]*v[i];}
 return Math.max(0,Math.min(1,ab/Math.sqrt(aa*bb)));
}
export function createLocalPruner(evidence){
 const table=validateSemanticEmbeddings(evidence);
 function propose(genome,rng,policy){
  assert.ok(['local-random','local-semantic'].includes(policy));
  const eligible=edges(genome).filter(x=>x.edge.words.length>1);
  if(!eligible.length)return {genome:structuredClone(genome),proposal:{status:'no-eligible-type',scope:'local-edge'}};
  const target=eligible[draw(rng,eligible.length)],words=target.edge.words,n=words.length;
  const sampled=Array.from({length:PAIRS},()=>{
   const i=draw(rng,n),j0=draw(rng,n-1),j=j0>=i?j0+1:j0;
   const cosine=similarity(table,words[i],words[j]);
   return {i,j,cosine,weight:policy==='local-semantic'?1+Math.floor(100*(cosine??0)**2):1};
  });
  let ticket=draw(rng,sampled.reduce((s,p)=>s+p.weight,0));
  const selected=sampled.find(p=>{ticket-=p.weight;return ticket<0;});assert.ok(selected);
  const next=structuredClone(genome),edge=next.resources.sentences[target.sentence].graph.nodes[target.node].edges[target.index];
  const [word]=edge.words.splice(selected.i,1);assert.ok(edge.words.length);
  return {genome:next,proposal:{status:'proposed',scope:'local-edge',sentence:target.sentence,node:target.node,index:target.index,word,partner:words[selected.j],edgeCount:1,wordsBefore:n,wordsAfter:n-1,sampledPairs:PAIRS,knownPairs:sampled.filter(p=>p.cosine!==null).length,selectedCosine:selected.cosine,selectedWeight:selected.weight}};
 }
 return Object.freeze({propose});
}
