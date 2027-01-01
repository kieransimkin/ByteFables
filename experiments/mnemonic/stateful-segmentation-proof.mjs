// Research-only exact language ambiguity audit. No payload or checksum assumption.
import assert from 'node:assert/strict';
import {compileCountedGrammar} from './counted-grammar.mjs';
export const LIMITS=Object.freeze({maxStates:250000,maxWork:50000000});

// A token NFA without epsilon edges: after consuming a token, either end
// an accepting clause or continue inside it. Boundary states encode the
// story phase, interior states encode the particular transition and depth.
export function wordMachine(resource){
 const graphs=new Map();
 for(const s of resource.sentences){
  assert.ok(!graphs.has(s.id));
  compileCountedGrammar(s.id,s.graph);
  graphs.set(s.id,s.graph);
 }
 const story=resource.stories.find(s=>s.id==='story');assert.ok(story);
 const states=story.states.map(s=>({accept:s.accept,boundary:true,edges:[]}));
 const memo=new Map();
 function interior(from,index,node,depth){
  const key=JSON.stringify([from,index,node,depth]);
  if(memo.has(key))return memo.get(key);
  assert.ok(states.length<LIMITS.maxStates,'Word machine state budget exceeded');
  const id=states.length;memo.set(key,id);
  states.push({accept:false,boundary:false,edges:[]});
  expand(id,from,index,node,depth);
  return id;
 }
 function expand(id,from,index,node,depth){
  const e=story.states[from].edges[index],g=graphs.get(e.grammar);
  assert.ok(e.maxWords>=1&&e.maxWords<=64&&g&&g.nodes[node]);
  for(const edge of g.nodes[node].edges){
   const d=depth+1,target=g.nodes[edge.to];assert.ok(target);
   if(d>e.maxWords)continue;
   if(target.accept&&d>=1)states[id].edges.push({words:edge.words,to:e.to});
   if(d<e.maxWords&&target.edges.length)states[id].edges.push({words:edge.words,to:interior(from,index,edge.to,d)});
  }
 }
 for(const [from,s] of story.states.entries()){
  const seen=new Set();
  for(const [index,e] of s.edges.entries()){
   const graph=graphs.get(e.grammar);assert.ok(graph);
   const rows=compileCountedGrammar(e.grammar,graph).rows.filter(r=>r.words<=e.maxWords);
   assert.ok(rows.length&&rows.every(r=>Number.isSafeInteger(r.words)&&r.words>=1&&r.words<=64));
   assert.ok(Number.isInteger(e.to)&&e.to>=0&&e.to<story.states.length);
   for(const edge of graph.nodes[graph.start].edges)for(const w of edge.words){
    assert.ok(!seen.has(w),'Overlapping story roots');seen.add(w);
   }
   expand(from,from,index,graph.start,0);
  }
 }
 return {states,start:0};
}

// Product search over equal input words; divergence persists even when
// paths reconverge. The finite graph is exhausted for all-length proofs.
// For a specified exact length, include depth in the visited key.
export function proveSegmentation(machine,{exactWords=null,maxStates=LIMITS.maxStates,maxWork=LIMITS.maxWork}={}){
 assert.ok(exactWords===null||Number.isInteger(exactWords)&&exactWords>=1&&exactWords<=64);
 assert.ok(Number.isSafeInteger(maxStates)&&maxStates>=1&&maxStates<=LIMITS.maxStates);
 assert.ok(Number.isSafeInteger(maxWork)&&maxWork>=1&&maxWork<=LIMITS.maxWork);
 const {states,start}=machine;assert.ok(states.length&&start===0);
 const ids=new Map(),sets=new Map(),cache=new Map();
 let work=0;
 const BUDGET=Symbol('budget');
 function tick(n=1){work+=n;if(work>maxWork)throw BUDGET;}
 function labelId(words){if(!ids.has(words))ids.set(words,ids.size);return ids.get(words);}
 function common(a,b){
  let x=labelId(a),y=labelId(b);if(x>y)[x,y]=[y,x];
  const key=x+':'+y;if(cache.has(key))return cache.get(key);
  let hit=null;
  if(a===b)hit=a[0]??null;
  else{
   if(a.length>b.length)[a,b]=[b,a];
   if(!sets.has(b)){tick(b.length);sets.set(b,new Set(b));}
   const s=sets.get(b);
   for(const w of a){tick();if(s.has(w)){hit=w;break;}}
  }
  if(cache.size<500000)cache.set(key,hit);
  return hit;
 }
 const queue=[],seen=new Set();
 function add(a,b,diverged,depth,parent,token){
  const key=JSON.stringify([a,b,diverged,...(exactWords===null?[]:[depth])]);
  if(seen.has(key))return;
  if(queue.length>=maxStates)throw BUDGET;
  seen.add(key);queue.push({a,b,diverged,depth,parent,token});
 }
 function witness(index){
  const path=[];
  while(queue[index].parent!==null){path.push(queue[index]);index=queue[index].parent;}
  path.reverse();
  const words=path.map(x=>x.token);
  const render=side=>{
   const clauses=[];let current=[];
   for(const step of path){
    current.push(step.token);
    if(states[step[side]].boundary){const s=current.join(' ');clauses.push(s[0].toUpperCase()+s.slice(1)+'.');current=[];}
   }
   assert.equal(current.length,0);return clauses.join(' ');
  };
  const first=render('a'),second=render('b');assert.notEqual(first,second);
  return {words,first,second};
 }
 try{
  add(start,start,false,0,null,null);
  for(let k=0;k<queue.length;k++){
   const {a,b,diverged,depth}=queue[k],l=states[a],r=states[b];
   if(diverged&&l.accept&&r.accept&&(exactWords===null||depth===exactWords))
    return {status:'ambiguous',exactWords,visited:queue.length,work,witness:witness(k)};
   if(exactWords!==null&&depth>=exactWords)continue;
   for(const x of l.edges)for(const y of r.edges){
    tick();const token=common(x.words,y.words);
    if(token!==null)add(x.to,y.to,diverged||x.to!==y.to,depth+1,k,token);
   }
  }
  return {status:'unambiguous',exactWords,visited:queue.length,work};
 }catch(e){
  if(e!==BUDGET)throw e;
  return {status:'inconclusive-budget',exactWords,visited:queue.length,work};
 }
}
