// Add disjoint short opening resources to a frozen qualified tail grammar.
import assert from 'node:assert/strict';
import {compileCountedGrammar} from './counted-grammar.mjs';
import {LARGE_RESOURCE_LIMITS,XL_RESOURCE_LIMITS} from './functional-genome.mjs';
import {resourceSize} from './glimmerfable-syllable-budget.mjs';
const token=w=>typeof w==='string'&&/^[a-z]{1,64}$/.test(w);
export function extendShortOpenings(parent,plan,captionRows,cuePool,{limits=LARGE_RESOURCE_LIMITS}={}){
 assert.ok(limits===LARGE_RESOURCE_LIMITS||limits===XL_RESOURCE_LIMITS,'Unknown resource tier');
 assert.ok(captionRows instanceof Map&&cuePool instanceof Set);
 const original=parent.stories[0].states[0],oldIds=new Set(original.edges.map(e=>e.grammar)),used=new Set();
 assert.ok(original.edges.length&&original.edges.every(e=>e.to===original.edges[0].to));
 for(const s of parent.sentences.filter(s=>oldIds.has(s.id)))for(const e of s.graph.nodes[s.graph.start].edges)for(const w of e.words){
  assert.ok(!used.has(w));used.add(w);
 }
 const newSentences=[],edges=[];
 const reserve=w=>{assert.ok(token(w)&&!used.has(w),'Overlapping short-opening root');used.add(w);};
 function add(id,graph,length,capacity){
  assert.ok(!parent.sentences.some(s=>s.id===id));
  assert.deepEqual(compileCountedGrammar(id,graph).rows.map(r=>[r.words,r.capacity]),[[length,capacity]]);
  newSentences.push({id,graph});edges.push({grammar:id,to:original.edges[0].to,maxWords:length});
 }
 assert.equal(String(plan.cues.length),plan.cueCapacity);
 for(const w of plan.cues){assert.ok(cuePool.has(w));reserve(w);}
 if(plan.cues.length){
  if(plan.cues.length>65536)return {resource:null,reason:'cue-edge-budget'};
  add('short-cue',{start:'r',nodes:{r:{accept:false,edges:[{words:[...plan.cues].sort(),to:'e'}]},e:{accept:true,edges:[]}}},1,BigInt(plan.cueCapacity));
 }
 const grouped=new Map();let count=0n;
 for(const {word,suffixCount} of plan.captions){
  reserve(word);const ws=captionRows.get(word);
  assert.ok(ws?.length&&ws.length===suffixCount);
  assert.ok(ws.every(token)&&new Set(ws).size===ws.length);
  const sig=JSON.stringify([...ws].sort());
  if(!grouped.has(sig))grouped.set(sig,[]);grouped.get(sig).push(word);
  count+=BigInt(ws.length);
 }
 assert.equal(String(count),plan.captionCapacity);
 const entries=[...grouped].sort((a,b)=>a[0]<b[0]?-1:a[0]>b[0]?1:0);
 for(let offset=0;offset<entries.length;offset+=256){
  const nodes={r:{accept:false,edges:[]},e:{accept:true,edges:[]}};let mass=0n;
  for(const [sig,roots] of entries.slice(offset,offset+256)){
   const ws=JSON.parse(sig),to='s'+nodes.r.edges.length;
   if(ws.length>65536||roots.length>65536)return {resource:null,reason:'caption-edge-budget'};
   nodes.r.edges.push({words:roots.sort(),to});nodes[to]={accept:false,edges:[{words:ws,to:'e'}]};
   mass+=BigInt(ws.length)*BigInt(roots.length);
  }
  add('short-caption-'+Math.floor(offset/256),{start:'r',nodes},2,mass);
 }
 const sentences=[...parent.sentences,...newSentences],stories=parent.stories.map((s,i)=>i===0?{...s,states:s.states.map((st,j)=>j===0?{...st,edges:[...st.edges,...edges]}:st)}:s);
 const resource={sentences,stories},size=resourceSize(resource),receipt={size,addedGrammars:newSentences.length,openingTransitions:stories[0].states[0].edges.length};
 if(sentences.length>160||receipt.openingTransitions>16)return {resource:null,reason:'story-transition-or-resource-limit',...receipt};
 if(size.tokenOccurrences>limits.tokenOccurrences||size.jsonChars>limits.jsonChars)return {resource:null,reason:'resource-budget',...receipt};
 return {resource,reason:null,...receipt};
}
