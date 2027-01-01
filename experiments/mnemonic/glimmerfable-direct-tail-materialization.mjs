// Directly construct shared, bounded pair resources from exact projected unions.
import assert from 'node:assert/strict';
import {compileCountedGrammar} from './counted-grammar.mjs';
import {optimiseGates,optimalCounts} from './glimmerfable-optimal-grounding-gates.mjs';
import {resourceFor} from './glimmerfable-concrete-tail-expansion.mjs';
import {openingMass} from './glimmerfable-transitive-opening-density.mjs';
import {counts} from './glimmerfable-bass-ben-stories.mjs';
import {resourceSize} from './glimmerfable-syllable-budget.mjs';
import {LARGE_RESOURCE_LIMITS,XL_RESOURCE_LIMITS} from './functional-genome.mjs';
const IDS=['global','unrestricted','early-anchor','defer-anchor'];
// Identical full suffix signatures can share a shard. Different signatures
// for one root cannot share an outgoing transition, even if they overlap.
export function materializeProjected(parent,u,mode,{rootLimit=256,limits=LARGE_RESOURCE_LIMITS}={}){
 assert.ok(limits===LARGE_RESOURCE_LIMITS||limits===XL_RESOURCE_LIMITS);
 assert.ok(Number.isInteger(rootLimit)&&rootLimit>=1&&rootLimit<=256);
 assert.ok(u.languages instanceof Map);
 const g=optimiseGates(u.fullRows,u.anchoredRows),mass=[g.A,g.F,g.H,g.M],masks=new Map(),logical=IDS.map(()=>new Map());
 const decoded=new Map(),subsetChecks=new Map();
 function suffix(s){
  if(!decoded.has(s)){
   const a=JSON.parse(s);
   assert.ok(Array.isArray(a)&&a.length&&a.every(w=>typeof w==='string'&&/^[a-z]{1,64}$/.test(w))&&new Set(a).size===a.length);
   assert.equal(JSON.stringify([...a].sort()),s);
   decoded.set(s,a);
  }
  return decoded.get(s);
 }
 for(const [w,{full,anchored}] of u.languages){
  assert.match(w,/^[a-z]{1,64}$/);assert.ok(g.early.has(w)!==g.defer.has(w));
  const f=suffix(full);
  if(anchored){
   if(!subsetChecks.has(full))subsetChecks.set(full,new Set());
   if(!subsetChecks.get(full).has(anchored)){
    const set=new Set(f);assert.ok(suffix(anchored).every(x=>set.has(x)));subsetChecks.get(full).add(anchored);
   }
  }
  const signatures=[anchored,full,g.early.has(w)?anchored:null,g.defer.has(w)?full:null];
  const variants=new Map();
  for(const [i,s] of signatures.entries())if(s){
   logical[i].set(w,s);variants.set(s,(variants.get(s)??0)|(1<<i));
  }
  for(const [s,mask] of variants){
   if(!masks.has(mask))masks.set(mask,new Map());
   const p=masks.get(mask);if(!p.has(s))p.set(s,[]);p.get(s).push(w);
  }
 }
 assert.deepEqual(logical.map(m=>[...m.values()].reduce((n,s)=>n+BigInt(suffix(s).length),0n)),mass);
 const shards=[],membership=new Map(IDS.map(id=>[id,[]]));
 for(const [mask,parts] of [...masks].sort((a,b)=>a[0]-b[0])){
  const entries=[...parts].sort((a,b)=>a[0]<b[0]?-1:a[0]>b[0]?1:0);
  for(let offset=0;offset<entries.length;offset+=rootLimit){
   const id='direct-tail-'+mask+'-'+Math.floor(offset/rootLimit),nodes={r:{accept:false,edges:[]},e:{accept:true,edges:[]}};
   for(const [s,roots] of entries.slice(offset,offset+rootLimit)){
    const second=suffix(s);
    if(roots.length>65536||second.length>65536)return {resource:null,reason:'edge-token-limit',mask};
    const to='s'+nodes.r.edges.length;
    nodes.r.edges.push({words:[...roots].sort(),to});nodes[to]={accept:false,edges:[{words:second,to:'e'}]};
   }
   const graph={start:'r',nodes};compileCountedGrammar(id,graph);shards.push({id,graph});
   for(const [i,key] of IDS.entries())if(mask&(1<<i))membership.get(key).push(id);
  }
 }
 const shardById=new Map(shards.map(s=>[s.id,s.graph]));
 for(const [i,key] of IDS.entries()){
  const rebuilt=new Map();
  for(const id of membership.get(key)){
   const graph=shardById.get(id);
   for(const edge of graph.nodes.r.edges){
    const s=JSON.stringify(graph.nodes[edge.to].edges[0].words);
    for(const w of edge.words){assert.ok(!rebuilt.has(w));rebuilt.set(w,s);}
   }
  }
  assert.equal(rebuilt.size,logical[i].size);
  for(const [w,s] of logical[i])assert.equal(rebuilt.get(w),s);
 }
 // Build the known story-state template using logical placeholders only;
 // never materialize oversized logical grammars.
 const rootIds=new Set(parent.stories[0].states[0].edges.map(e=>e.grammar));
 const opening={sentences:parent.sentences.filter(s=>rootIds.has(s.id)),stories:parent.stories};
 const placeholders=Object.fromEntries(IDS.filter((_,i)=>mass[i]>0n).map(id=>[id,{}]));
 const template=resourceFor(opening,placeholders,mode);
 const stories=template.stories.map(s=>({...s,states:s.states.map(state=>({...state,edges:state.edges.flatMap(e=>membership.has(e.grammar)?membership.get(e.grammar).map(grammar=>({...e,grammar})):[e])}))}));
 const sentences=[...opening.sentences,...shards],maxTransitions=Math.max(...stories.flatMap(s=>s.states.map(st=>st.edges.length)));
 const receipt={mass:mass.map(String),shards:shards.length,membership:Object.fromEntries(membership),maxTransitions};
 if(sentences.length>160||maxTransitions>16)return {resource:null,reason:'story-transition-or-resource-limit',...receipt};
 assert.equal(new Set(sentences.map(s=>s.id)).size,sentences.length);
 const rootsById=new Map(sentences.map(s=>[s.id,s.graph.nodes[s.graph.start].edges.flatMap(e=>e.words)]));
 for(const story of stories)for(const state of story.states){
  const seen=new Set();
  for(const e of state.edges)for(const w of rootsById.get(e.grammar)){assert.ok(!seen.has(w));seen.add(w);}
 }
 const resource={sentences,stories},size=resourceSize(resource);
 if(size.tokenOccurrences>limits.tokenOccurrences||size.jsonChars>limits.jsonChars)return {resource:null,reason:'resource-budget',size,...receipt};
 const openingRadices=openingMass(resource);
 // The original eight-scene opening was balanced; lexical filtering may
 // leave unequal branch masses. Factor out the old eight-scene multiplier.
 const unit=optimalCounts([1n,1n],...mass,mode);
 const total=unit.map((n,w)=>{assert.equal(n%8n,0n);return n/8n*openingRadices[w%2];});
 assert.deepEqual(counts(resource,512),total);
 return {resource,total,reason:null,size,...receipt};
}
