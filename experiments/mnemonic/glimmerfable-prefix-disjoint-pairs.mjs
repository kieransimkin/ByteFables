// Restore grounded pairs sharing an actor-event root, only when the
// second token distinguishes the two widths. No new vocabulary or ambiguity.
import assert from 'node:assert/strict';
import {compileCountedGrammar} from './counted-grammar.mjs';
import {COMMAND_LIMITS} from './glimmerfable-described-commands.mjs';
export function restorePrefixDisjointPairs(actor,pairs,limits=COMMAND_LIMITS){
 const [row]=compileCountedGrammar('actor',actor).rows;
 assert.equal(row.words,3);
 assert.equal(compileCountedGrammar('actor',actor).rows.length,1);
 const pairRoots=new Map(),suffixes=new Map(),BUDGET=Symbol('restore-budget');
 let work=0,tokens=0,recovered=0n,overlap=0n;
 function tick(n){work+=n;if(work>limits.work)throw BUDGET;}
 try{
  for(const [i,g] of pairs.entries()){
   const rows=compileCountedGrammar('pair-'+i,g).rows;
   assert.ok(rows.length===1&&rows[0].words===2);
   for(const e of g.nodes[g.start].edges){
    const k=i+':'+e.to;
    if(!suffixes.has(k))suffixes.set(k,g.nodes[e.to].edges.flatMap(s=>s.words).sort());
    for(const w of e.words){assert.ok(!pairRoots.has(w));pairRoots.set(w,k);}
   }
  }
  const nodes=Object.fromEntries(Object.entries(actor.nodes).map(([id,n])=>[id,{accept:n.accept,edges:n.edges.map(e=>({to:e.to,words:[...e.words]}))}]));
  tokens=Object.values(nodes).reduce((n,s)=>n+s.edges.reduce((m,e)=>m+e.words.length,0),0);
  const fresh=()=>{let id;do{id='restored-'+serial++;}while(Object.hasOwn(nodes,id));return id;};
  let serial=0;
  const terminal=fresh();nodes[terminal]={accept:true,edges:[]};
  const middle=new Map(),roots=new Map(),cache=new Map();
  for(const e of actor.nodes[actor.start].edges){
   const n=actor.nodes[e.to];assert.ok(!n.accept);
   const eventSecond=new Set(n.edges.flatMap(x=>x.words));
   for(const w of e.words){
    const k=pairRoots.get(w);let to=e.to;
    if(k!==undefined){
     const key=JSON.stringify([e.to,k]);
     if(!cache.has(key)){
      const original=suffixes.get(k);tick(original.length);
      const extra=original.filter(x=>!eventSecond.has(x));
      let dest=e.to;
      if(extra.length){
       const signature=JSON.stringify([e.to,extra]);
       if(!middle.has(signature)){
        dest=fresh();nodes[dest]={accept:false,edges:[...n.edges.map(x=>({to:x.to,words:[...x.words]})),{to:terminal,words:extra}]};
        tokens+=n.edges.reduce((m,x)=>m+x.words.length,0)+extra.length;
        middle.set(signature,dest);
        if(Object.keys(nodes).length>limits.nodes||nodes[dest].edges.length>limits.edges||extra.length>65536||tokens>limits.tokens)throw BUDGET;
       }else dest=middle.get(signature);
      }
      cache.set(key,{to:dest,added:extra.length,overlap:original.length-extra.length});
     }
     const result=cache.get(key);to=result.to;recovered+=BigInt(result.added);overlap+=BigInt(result.overlap);
    }
    if(!roots.has(to))roots.set(to,[]);roots.get(to).push(w);
   }
  }
  if(!recovered)return {graph:null,reason:'no-prefix-disjoint-pairs',recovered:'0',overlap:String(overlap),work};
  nodes[actor.start].edges=[...roots].sort((a,b)=>a[0]<b[0]?-1:1).map(([to,words])=>({to,words:words.sort()}));
  if(roots.size>limits.edges||[...roots.values()].some(ws=>ws.length>65536))throw BUDGET;
  const live=new Set();function walk(id){if(live.has(id))return;live.add(id);for(const e of nodes[id].edges)walk(e.to);}walk(actor.start);
  const graph={start:actor.start,nodes:Object.fromEntries(Object.entries(nodes).filter(([id])=>live.has(id)))};
  const rows=compileCountedGrammar('actor-pair',graph).rows;
  assert.deepEqual(rows.map(r=>[r.words,r.capacity]),[[2,recovered],[3,row.capacity]]);
  return {graph,reason:null,recovered:String(recovered),overlap:String(overlap),preservedTriples:String(row.capacity),work};
 }catch(e){if(e===BUDGET)return {graph:null,reason:'prefix-disjoint-resource-budget',work};throw e;}
}
