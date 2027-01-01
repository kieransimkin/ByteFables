// Count the joint frequency/syllable language without building oversized
// intermediate graphs. Materialise only a selected, representable language.
import assert from 'node:assert/strict';
import {compileCountedGrammar} from './counted-grammar.mjs';
import {capacityAt} from './glimmerfable-grounded-frequency-frontier.mjs';
import {CAPS} from './glimmerfable-syllable-budget.mjs';
const IDS=['global','unrestricted','early-anchor','defer-anchor'];
const allowed=(word,scores,syllables,floor)=>syllables.has(word)&&(scores.get(word)??0)>=floor;
export function combinedCount(graph,scores,syllables,cap,floor){
 assert.ok(CAPS.includes(cap)&&Number.isInteger(floor)&&floor>=0&&floor<=901);
 const memo=new Map(),root=graph.nodes[graph.start];assert.equal(root.accept,false);
 function suffix(id,remaining){
  const key=id+':'+remaining;if(memo.has(key))return memo.get(key);
  const n=graph.nodes[id];assert.equal(n.accept,false);
  const count=n.edges.reduce((sum,e)=>{
   assert.ok(graph.nodes[e.to].accept&&graph.nodes[e.to].edges.length===0);
   return sum+BigInt(e.words.filter(w=>allowed(w,scores,syllables,floor)&&syllables.get(w)<=remaining).length);
  },0n);memo.set(key,count);return count;
 }
 let total=0n;
 for(const e of root.edges){
  const bins=[0,0,0,0];
  for(const w of e.words)if(allowed(w,scores,syllables,floor)){
   const k=syllables.get(w);assert.ok(Number.isInteger(k)&&k>=1&&k<=3);bins[k]++;
  }
  for(let k=1;k<=3;k++)if(bins[k])total+=BigInt(bins[k])*suffix(e.to,cap-k);
 }
 return total;
}
export function combinedProject(graph,scores,syllables,cap,floor){
 const capacity=combinedCount(graph,scores,syllables,cap,floor);
 if(!capacity)return {graph:null,capacity,rootEdges:0,reason:null};
 const suffixes=new Map(),memo=new Map(),root=graph.nodes[graph.start];
 function suffix(id,remaining){
  const key=id+':'+remaining;if(memo.has(key))return memo.get(key);
  const words=graph.nodes[id].edges.flatMap(e=>e.words.filter(w=>allowed(w,scores,syllables,floor)&&syllables.get(w)<=remaining)).sort();
  const signature=JSON.stringify(words);memo.set(key,signature);return signature;
 }
 for(const e of root.edges)for(let k=1;k<=3;k++){
  const first=e.words.filter(w=>allowed(w,scores,syllables,floor)&&syllables.get(w)===k);if(!first.length)continue;
  const signature=suffix(e.to,cap-k);if(signature==='[]')continue;
  if(!suffixes.has(signature))suffixes.set(signature,[]);
  for(const w of first)suffixes.get(signature).push(w);
 }
 // A deterministic two-word language needs one distinct successor per
 // distinct allowed suffix set. Interning equal sets is exact, not pruning.
 const rootEdges=suffixes.size;
 if(rootEdges>256)return {graph:null,capacity,rootEdges,reason:'distinct-root-edge-limit'};
 const nodes={r:{accept:false,edges:[]},end:{accept:true,edges:[]}};
 for(const [signature,first] of suffixes){
  const second=JSON.parse(signature);
  if(first.length>65536||second.length>65536)return {graph:null,capacity,rootEdges,reason:'edge-token-limit'};
  const id='s'+nodes.r.edges.length;
  nodes.r.edges.push({words:first.sort(),to:id});
  nodes[id]={accept:false,edges:[{words:second,to:'end'}]};
 }
 const out={start:'r',nodes};
 assert.deepEqual(compileCountedGrammar('combined-projection',out).rows.map(r=>[r.words,r.capacity]),[[2,capacity]]);
 return {graph:out,capacity,rootEdges,reason:null};
}
export function combinedFrontier(graphs,scores,syllables,opening,words,bits,mode){
 assert.ok(words.length===2&&words[0]<words[1]&&[8,16,24,32].includes(bits));
 const targets=[32,33].map(size=>1n<<BigInt(size*8+bits));
 return CAPS.map(cap=>{
  const cache=new Map();
  function evaluate(floor){
   if(cache.has(floor))return cache.get(floor);
   const mass=IDS.map(id=>graphs[id]?combinedCount(graphs[id],scores,syllables,cap,floor):0n);
   const [A,F,H,M]=mass;assert.ok(A<=F&&H<=A&&M<=F);
   const capacities=words.map(w=>capacityAt(opening,...mass,mode,w));
   const feasible=A>0n&&F>0n&&H>0n&&capacities.every((n,i)=>n>=targets[i]);
   const row={floor,mass:mass.map(String),capacities:capacities.map(String),feasible};cache.set(floor,row);return row;
  }
  const {mass,capacities,feasible}=evaluate(0);
  if(!feasible)return {cap,mass,capacities,feasible};
  let lo=0,hi=901;assert.equal(evaluate(hi).feasible,false);
  while(hi-lo>1){const mid=Math.floor((lo+hi)/2);if(evaluate(mid).feasible)lo=mid;else hi=mid;}
  return {cap,mass,capacities,feasible,selected:evaluate(lo),next:evaluate(hi)};
 });
}
