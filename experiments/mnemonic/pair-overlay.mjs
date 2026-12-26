// Union an exact finite language with two-word Cartesian products.
// First-token overlap is allowed, but each accepted token sequence is
// counted exactly once. Existing reference graphs are not modified.
// Work is proportional to grouped transitions, not to the number of pairs.
import { compileCountedGrammar } from './counted-grammar.mjs';
const copy=x=>JSON.parse(JSON.stringify(x));
const validWords=xs=>Array.isArray(xs)&&xs.length>0&&xs.length<=6000&&new Set(xs).size===xs.length&&xs.every(w=>typeof w==='string'&&/^[a-z]{1,64}$/.test(w));
export function overlayPairs(base,groups){
 compileCountedGrammar('overlay-base',base);
 if(!Array.isArray(groups)||!groups.length||groups.length>24)throw Error('Invalid pair overlay groups');
 const ids=new Set();
 for(const g of groups){
  if(!g||typeof g.id!=='string'||!/^[a-z][a-z0-9-]{0,63}$/.test(g.id)||ids.has(g.id)||!validWords(g.first)||!validWords(g.second))throw Error('Invalid pair overlay group');
  ids.add(g.id);
 }
 const graph=copy(base),nodes=graph.nodes,root=nodes[graph.start],first=new Map(),acceptCopies=new Map();
 let next=0,work=0;
 const fresh=()=>{let id;do{id='overlay'+next++;}while(Object.hasOwn(nodes,id));return id;};
 const terminal=fresh();nodes[terminal]={accept:true,edges:[]};
 function tick(n=1){work+=n;if(work>2000000)throw Error('Pair overlay work budget exceeded');}
 function addWord(w){if(!first.has(w))first.set(w,{old:null,groups:[]});return first.get(w);}
 for(const edge of root.edges)for(const w of edge.words){tick();addWord(w).old=edge.to;}
 for(const [i,g] of groups.entries())for(const w of g.first){tick();addWord(w).groups.push(i);}
 const partitions=new Map();
 for(const [w,p] of first){
  const key=JSON.stringify([p.old,p.groups]);
  if(!partitions.has(key))partitions.set(key,{...p,words:[]});
  partitions.get(key).words.push(w);
 }
 function accepting(target){
  if(nodes[target].accept)return target;
  if(!acceptCopies.has(target)){
   const id=fresh();nodes[id]={...copy(nodes[target]),accept:true};acceptCopies.set(target,id);
  }
  return acceptCopies.get(target);
 }
 function mergeSecond(p){
  if(!p.groups.length)return p.old;
  const old=p.old===null?null:nodes[p.old],transitions=new Map();
  for(const e of old?.edges??[])for(const w of e.words){tick();transitions.set(w,e.to);}
  for(const i of p.groups)for(const w of groups[i].second){
   tick();transitions.set(w,transitions.has(w)?accepting(transitions.get(w)):terminal);
  }
  const edges=new Map();
  for(const [w,to] of transitions){if(!edges.has(to))edges.set(to,[]);edges.get(to).push(w);}
  const id=fresh();
  nodes[id]={accept:old?.accept??false,edges:[...edges].map(([to,words])=>({to,words:words.sort()}))};
  return id;
 }
 root.edges=[...partitions.values()].map(p=>({words:p.words.sort(),to:mergeSecond(p)}));
 const reachable=new Set();
 function visit(id){if(reachable.has(id))return;reachable.add(id);for(const e of nodes[id].edges)visit(e.to);}
 visit(graph.start);for(const id of Object.keys(nodes))if(!reachable.has(id))delete nodes[id];
 compileCountedGrammar('overlay-union',graph);
 return graph;
}
