// Factor identical root/suffix languages across logical two-word resources.
// New candidate construction only: rank order and genome identity may change.
import assert from 'node:assert/strict';
import {compileCountedGrammar} from './counted-grammar.mjs';
import {grammarSize} from './grammar-minimization.mjs';
const IDS=['global','unrestricted','early-anchor','defer-anchor'];
function index(graph){
 const compiled=compileCountedGrammar('share-source',graph);
 assert.equal(compiled.rows.length,1);assert.equal(compiled.rows[0].words,2);
 const roots=new Map();
 for(const e of graph.nodes[graph.start].edges){
  const n=graph.nodes[e.to];assert.equal(n.accept,false);
  const suffix=JSON.stringify(n.edges.flatMap(edge=>{
   const end=graph.nodes[edge.to];assert.equal(end.accept,true);assert.equal(end.edges.length,0);return edge.words;
  }).sort());
  for(const w of e.words){assert.ok(!roots.has(w));roots.set(w,suffix);}
 }
 return roots;
}
const tokens=resource=>resource.sentences.reduce((n,s)=>n+grammarSize(s.graph).tokens,0);
export function shareTailFragments(resource){
 const originals=resource.sentences.filter(s=>IDS.includes(s.id)),other=resource.sentences.filter(s=>!IDS.includes(s.id));
 assert.ok(originals.length>=3&&originals.length<=4);
 assert.equal(new Set(originals.map(s=>s.id)).size,originals.length);
 const byId=new Map(originals.map(s=>[s.id,index(s.graph)])),byRoot=new Map();
 // A root has at most one suffix language in each logical grammar.
 // Only identical full suffix sets may share a resource.
 for(const [i,id] of IDS.entries()){
  if(!byId.has(id))continue;
  for(const [w,signature] of byId.get(id)){
   if(!byRoot.has(w))byRoot.set(w,new Map());
   const variants=byRoot.get(w);variants.set(signature,(variants.get(signature)??0)|(1<<i));
  }
 }
 const masks=new Map();
 for(const [w,variants] of byRoot)for(const [signature,mask] of variants){
  if(!masks.has(mask))masks.set(mask,new Map());
  const suffixes=masks.get(mask);if(!suffixes.has(signature))suffixes.set(signature,[]);
  suffixes.get(signature).push(w);
 }
 const shards=[],membership=new Map(originals.map(s=>[s.id,[]]));
 const refusals=[];
 for(const [mask,suffixes] of [...masks].sort((a,b)=>a[0]-b[0])){
  const id='tail-shared-'+mask;
  assert.ok(!other.some(s=>s.id===id));
  if(suffixes.size>256){refusals.push({mask,reason:'root-edge-limit'});continue;}
  const nodes={r:{accept:false,edges:[]},end:{accept:true,edges:[]}};
  for(const [signature,first] of suffixes){
   const second=JSON.parse(signature);
   if(first.length>65536||second.length>65536){refusals.push({mask,reason:'edge-token-limit'});break;}
   const to='s'+nodes.r.edges.length;nodes.r.edges.push({words:first.sort(),to});
   nodes[to]={accept:false,edges:[{words:second,to:'end'}]};
  }
  if(refusals.length)return {resource:null,reason:'fragment-limit',refusals};
  const graph={start:'r',nodes};compileCountedGrammar(id,graph);
  shards.push({id,graph});
  for(const [i,logical] of IDS.entries())if(mask&(1<<i))membership.get(logical).push(id);
 }
 if(refusals.length)return {resource:null,reason:'fragment-limit',refusals};
 const shardIndex=new Map(shards.map(s=>[s.id,index(s.graph)]));
 // Independently reconstruct the complete root -> suffix set map for every
 // original grammar; counts alone would not prove language preservation.
 for(const [logical,parts] of membership){
  const rebuilt=new Map();
  for(const id of parts)for(const [w,suffix] of shardIndex.get(id)){
   assert.ok(!rebuilt.has(w),'Overlapping shared fragment roots');rebuilt.set(w,suffix);
  }
  const original=byId.get(logical);assert.equal(rebuilt.size,original.size);
  for(const [w,suffix] of original)assert.equal(rebuilt.get(w),suffix,'Changed logical pair language');
 }
 const used=new Set(),stories=resource.stories.map(s=>({...s,states:s.states.map(state=>{
  const edges=state.edges.flatMap(e=>membership.has(e.grammar)?membership.get(e.grammar).map(grammar=>({...e,grammar})):[e]);
  for(const e of edges)used.add(e.grammar);
  return {...state,edges};
 })}));
 const sentences=[...other,...shards];
 if(sentences.length>160||stories.some(s=>s.states.some(state=>state.edges.length>16)))return {resource:null,reason:'story-transition-or-resource-limit'};
 assert.ok(shards.every(s=>used.has(s.id)));
 const rootsById=new Map(sentences.map(s=>[s.id,s.graph.nodes[s.graph.start].edges.flatMap(e=>e.words)]));
 for(const story of stories)for(const state of story.states){
  const seen=new Set();
  for(const e of state.edges)for(const w of rootsById.get(e.grammar)){
   assert.ok(!seen.has(w),'Shared transition roots overlap');seen.add(w);
  }
 }
 const result={sentences,stories};
 return {resource:result,reason:null,beforeTokens:tokens(resource),afterTokens:tokens(result),shards:shards.length,membership:Object.fromEntries(membership),maxTransitions:Math.max(...stories.flatMap(s=>s.states.map(state=>state.edges.length)))};
}
