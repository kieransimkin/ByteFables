// Matched global lexical pruning proposals. Exact homophone graph only.
// Removing a type from every edge is necessary to eliminate its global
// vocabulary collision; the construction certificate remains a separate gate.
import assert from 'node:assert/strict';
import {validateLexicalEvidence} from './lexical-fitness.mjs';
const edges=g=>g.resources.sentences.flatMap(s=>Object.values(s.graph.nodes).flatMap(n=>n.edges));
export function vocabularyPruneOptions(genome,table){
 validateLexicalEvidence(table);
 const occurrences=new Map(),protectedWords=new Set(),groups=new Map();
 for(const e of edges(genome)){
  assert.ok(e.words.length>0&&new Set(e.words).size===e.words.length);
  for(const w of e.words)occurrences.set(w,(occurrences.get(w)??0)+1);
  if(e.words.length===1)protectedWords.add(e.words[0]);
 }
 for(const w of occurrences.keys())for(const p of (Object.hasOwn(table.words,w)?table.words[w].phones:[])){
  if(!groups.has(p))groups.set(p,new Set());groups.get(p).add(w);
 }
 const neighbors=new Map();
 for(const group of groups.values())if(group.size>1)for(const w of group){
  if(!neighbors.has(w))neighbors.set(w,new Set());
  for(const v of group)if(v!==w)neighbors.get(w).add(v);
 }
 return [...occurrences].filter(([w])=>!protectedWords.has(w)).map(([word,edgeCount])=>({
  word,edgeCount,homophonePartners:neighbors.get(word)?.size??0
 })).sort((a,b)=>a.word<b.word?-1:a.word>b.word?1:0);
}
export function proposeGlobalPrune(genome,table,rng,policy){
 assert.ok(['random-type','homophone-directed','homophone-weighted'].includes(policy));
 let options=vocabularyPruneOptions(genome,table);
 if(policy==='homophone-directed'){
  const max=options.reduce((n,x)=>Math.max(n,x.homophonePartners),0);
  options=max?options.filter(x=>x.homophonePartners===max):[];
 }
 // No opportunistic fallback or retries. A no-op consumes the proposal.
 if(!options.length)return structuredClone(genome);
 // Weighted sampling gives every positive-degree eligible type a chance,
 // without altering the historical policies or making additional proposals.
 const weights=options.map(x=>policy==='homophone-weighted'?x.homophonePartners:1);
 const total=weights.reduce((a,b)=>a+b,0);
 if(!total)return structuredClone(genome);
 let ticket=rng(total);assert.ok(Number.isInteger(ticket)&&ticket>=0&&ticket<total);
 const target=options.find((_,i)=>{ticket-=weights[i];return ticket<0;});
 assert.ok(target);
 const next=structuredClone(genome);
 for(const e of edges(next)){
  e.words=e.words.filter(w=>w!==target.word);assert.ok(e.words.length);
 }
 return next;
}
export function describeGlobalPrune(before,after,table){
 const remaining=new Set(edges(after).flatMap(e=>e.words));
 const removed=vocabularyPruneOptions(before,table).filter(x=>!remaining.has(x.word));
 assert.ok(removed.length<=1);
 return removed.length?{...removed[0],status:'proposed'}:{status:'no-eligible-type'};
}
