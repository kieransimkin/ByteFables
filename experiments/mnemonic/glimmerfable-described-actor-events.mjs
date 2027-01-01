// Join adjective/plural-actor and animate-actor/past-action languages.
// Class-level compatibility, not attested phrase or reviewed story semantics.
import assert from 'node:assert/strict';
import {COMMAND_LIMITS} from './glimmerfable-described-commands.mjs';
export function describedActorEvents(descriptions,actions,anchors,syllables,cap,blocked=new Set(),limits=COMMAND_LIMITS){
 assert.ok(Number.isInteger(cap)&&cap>=3&&cap<=8);
 assert.ok(descriptions.languages instanceof Map&&actions.languages instanceof Map);
 const parsed=new Map(),intern=new Map(),nodes={e:{accept:true,edges:[]}},BUDGET=Symbol('actor-event-budget');
 let work=0,tokens=0,mass=0n;
 function tick(n){work+=n;if(work>limits.work)throw BUDGET;}
 function decode(s){
  if(!parsed.has(s)){const a=JSON.parse(s);assert.ok(a.length&&new Set(a).size===a.length);parsed.set(s,a);}
  return parsed.get(s);
 }
 function cost(w){const n=syllables.get(w);assert.ok(Number.isInteger(n)&&n>=1&&n<=3);return n;}
 function add(edges){
  if(edges.length>limits.edges)throw BUDGET;
  const k=JSON.stringify(edges);if(intern.has(k))return intern.get(k);
  if(Object.keys(nodes).length>=limits.nodes-1)throw BUDGET;
  for(const e of edges){if(e.words.length>65536)throw BUDGET;tokens+=e.words.length;}
  if(tokens>limits.tokens)throw BUDGET;
  const id='n'+intern.size;intern.set(k,id);nodes[id]={accept:false,edges};return id;
 }
 const edgesOf=m=>[...m].sort((a,b)=>a[0]<b[0]?-1:1).map(([to,words])=>({to,words:words.sort()}));
 try{
  const groups=new Map();
  for(const [w,row] of descriptions.languages){
   if(blocked.has(w))continue;
   const key=JSON.stringify([row.full,cost(w),anchors.has(w)]);
   if(!groups.has(key))groups.set(key,{actors:decode(row.full),n:cost(w),hit:anchors.has(w),words:[]});
   groups.get(key).words.push(w);
  }
  const roots=new Map(),verbCache=new Map(),rootMass={};
  for(const a of groups.values()){
   const middle=new Map();let count=0n;
   for(const actor of a.actors){
    tick(1);
    const row=actions.languages.get(actor);if(!row)continue;
    const left=cap-a.n-cost(actor),hit=a.hit||anchors.has(actor);
    if(left<1)continue;
    const key=JSON.stringify([row.full,left,hit]);
    if(!verbCache.has(key)){
     const vs=decode(row.full);tick(vs.length);
     verbCache.set(key,vs.filter(v=>cost(v)<=left&&(hit||anchors.has(v))).sort());
    }
    const verbs=verbCache.get(key);if(!verbs.length)continue;
    const to=add([{words:verbs,to:'e'}]);
    if(!middle.has(to))middle.set(to,[]);middle.get(to).push(actor);
    count+=BigInt(verbs.length);
   }
   if(!count)continue;
   const to=add(edgesOf(middle));
   if(!roots.has(to))roots.set(to,[]);roots.get(to).push(...a.words);
   for(const w of a.words)rootMass[w]=String(count);
   mass+=BigInt(a.words.length)*count;
  }
  if(!mass)return {graph:null,reason:'no-described-actor-events',mass:'0',work};
  const edges=edgesOf(roots);
  tokens+=edges.reduce((n,e)=>n+e.words.length,0);
  if(edges.length>limits.edges||edges.some(e=>e.words.length>65536)||tokens>limits.tokens)throw BUDGET;
  nodes.r={accept:false,edges};
  return {graph:{start:'r',nodes},reason:null,mass:String(mass),work,tokens,roots:Object.keys(rootMass).length,rootMass};
 }catch(e){if(e===BUDGET)return {graph:null,reason:'described-actor-event-resource-budget',work};throw e;}
}
