// Two grounded three-word events replace three virtual pair slots.
import assert from 'node:assert/strict';
import {compileCountedGrammar} from './counted-grammar.mjs';
import {counts} from './glimmerfable-bass-ben-stories.mjs';
import {openingMass} from './glimmerfable-transitive-opening-density.mjs';
import {resourceSize} from './glimmerfable-syllable-budget.mjs';
import {XL_RESOURCE_LIMITS} from './functional-genome.mjs';

// Project only existing three-word event paths, never invent combinations.
// Track remaining syllables and at least one global anchor on every path.
export function tripleGraph(graph,anchors,scores,syllables,cap,floor){
 const nodes={},memo=new Map(),intern=new Map();
 function visit(id,depth,left,hit){
  const key=JSON.stringify([id,depth,left,hit]);
  if(memo.has(key))return memo.get(key);
  const n=graph.nodes[id],accept=depth===3&&n.accept&&hit,groups=new Map();
  if(depth<3)for(const e of n.edges){
   const partitions=new Map();
   for(const w of e.words){
    const k=syllables.get(w);
    if(!scores.has(w)||scores.get(w)<floor||!Number.isInteger(k)||k<1||k>3||k>left)continue;
    const next=JSON.stringify([left-k,hit||anchors.has(w)]);
    if(!partitions.has(next))partitions.set(next,[]);
    partitions.get(next).push(w);
   }
   for(const [key,words] of partitions){
    const [remaining,seen]=JSON.parse(key),to=visit(e.to,depth+1,remaining,seen);
    if(to!==null){if(!groups.has(to))groups.set(to,[]);groups.get(to).push(...words);}
   }
  }
  if(!accept&&!groups.size){memo.set(key,null);return null;}
  const edges=[...groups].map(([to,words])=>({to,words:[...words].sort()})).sort((a,b)=>a.to<b.to?-1:a.to>b.to?1:0);
  const sig=JSON.stringify({accept,edges});let out=intern.get(sig);
  if(out===undefined){out='n'+intern.size;intern.set(sig,out);nodes[out]={accept,edges};}
  memo.set(key,out);return out;
 }
 const start=visit(graph.start,0,cap,false);
 if(start===null)return null;
 const used=new Set();function walk(id){if(used.has(id))return;used.add(id);for(const e of nodes[id].edges)walk(e.to);}walk(start);
 return {start,nodes:Object.fromEntries(Object.entries(nodes).filter(([id])=>used.has(id)))};
}
export function tripleCycleCounts(opening,A,T,C,max=512){
 assert.ok([A,T,C].every(n=>typeof n==='bigint'&&n>0n));
 const cycle=A*T*T*C,prefix=[1n,A,0n,0n,A*T*T];
 return Array.from({length:max+1},(_,w)=>{
  const l=w%2?3:2;
  if(w<l)return 0n;
  const n=(w-l)/2;
  return opening[w%2]*cycle**BigInt(Math.floor(n/5))*prefix[n%5];
 });
}
export function buildTripleCycle(built,commands,anchors,scores,syllables,cap,floor){
 const parent=built.resource,root=parent.stories[0].states[0];
 const rootIds=new Set(root.edges.map(e=>e.grammar)),globalIds=new Set(built.membership.global);
 const openings=parent.sentences.filter(s=>rootIds.has(s.id)),global=parent.sentences.filter(s=>globalIds.has(s.id));
 const triples=[];let T=0n;
 for(const s of openings){
  const graph=tripleGraph(s.graph,anchors,scores,syllables,cap+2,floor);
  if(!graph)continue;
  const id='cycle-triple-'+s.id,rows=compileCountedGrammar(id,graph).rows;
  assert.equal(rows.length,1);assert.equal(rows[0].words,3);T+=rows[0].capacity;triples.push({id,graph});
 }
 if(!T||!commands.mass)return {resource:null,reason:!T?'no-grounded-triples':'no-exclusive-commands',tripleMass:String(T),commandMass:String(commands.mass)};
 const buckets=new Map();
 for(const [w,s] of commands.rows){if(!buckets.has(s))buckets.set(s,[]);buckets.get(s).push(w);}
 const entries=[...buckets].sort((a,b)=>a[0]<b[0]?-1:a[0]>b[0]?1:0),cmd=[];let C=0n;
 for(let i=0;i<entries.length;i+=256){
  const id='cycle-command-'+Math.floor(i/256),nodes={r:{accept:false,edges:[]},e:{accept:true,edges:[]}};
  for(const [sig,roots] of entries.slice(i,i+256)){
   const heads=JSON.parse(sig),to='s'+nodes.r.edges.length;
   if(roots.length>65536||heads.length>65536)return {resource:null,reason:'command-edge-budget'};
   nodes.r.edges.push({words:[...roots].sort(),to});nodes[to]={accept:false,edges:[{words:heads,to:'e'}]};
  }
  const graph={start:'r',nodes},rows=compileCountedGrammar(id,graph).rows;assert.equal(rows.length,1);assert.equal(rows[0].words,2);C+=rows[0].capacity;cmd.push({id,graph});
 }
 assert.equal(C,commands.mass);
 const edge=(s,to,maxWords)=>({grammar:s.id,to,maxWords}),state=(accept,s,to,w)=>({accept,edges:s.map(g=>edge(g,to,w))});
 assert.ok(root.edges.every(e=>e.to===1));
 const resource={sentences:[...openings,...global,...triples,...cmd],stories:[{id:'story',states:[root,state(true,global,2,2),state(true,triples,3,3),state(false,triples,4,3),state(true,cmd,1,2)]}]};
 const size=resourceSize(resource),receipt={size,tripleMass:String(T),commandMass:String(C),tripleBranches:triples.length,commandShards:cmd.length,maxTransitions:Math.max(...resource.stories[0].states.map(s=>s.edges.length))};
 if(resource.sentences.length>160||receipt.maxTransitions>16||size.tokenOccurrences>XL_RESOURCE_LIMITS.tokenOccurrences||size.jsonChars>XL_RESOURCE_LIMITS.jsonChars)return {resource:null,reason:'triple-cycle-resource-budget',...receipt};
 const total=tripleCycleCounts(openingMass(resource),BigInt(built.mass[0]),T,C);
 assert.deepEqual(counts(resource,512),total);
 return {resource,total,reason:null,...receipt};
}
export function inspectTripleCycle(path,tails,anchors){
 assert.equal(path.length,tails.length+1);
 let words=0,grounded=0,triples=0,commands=0;
 for(const [i,ws] of tails.entries()){
  const slot=i%4,id=path[i+1],hit=ws.some(w=>anchors.has(w));
  assert.equal(ws.length,slot===1||slot===2?3:2);
  if(slot===0)assert.ok(hit);
  if(slot===1||slot===2){assert.ok(id.startsWith('cycle-triple-')&&hit);triples++;}
  if(slot===3){assert.ok(id.startsWith('cycle-command-'));commands++;}
  grounded+=Number(hit);words+=ws.length;
 }
 assert.notEqual(tails.length%4,2,'Incomplete triple block');
 assert.equal(words%2,0);
 return {virtualPairs:words/2,grounded,triples,commands};
}
