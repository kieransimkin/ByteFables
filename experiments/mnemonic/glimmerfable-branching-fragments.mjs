// A single counted, branching language: structure and words share one rank.
import assert from 'node:assert/strict';
import {compileCountedGrammar} from './counted-grammar.mjs';
import {pruneLanguage} from './grammar-language-policy.mjs';
import {counts} from './glimmerfable-bass-ben-stories.mjs';
import {openingMass} from './glimmerfable-transitive-opening-density.mjs';
import {resourceSize} from './glimmerfable-syllable-budget.mjs';
import {XL_RESOURCE_LIMITS} from './functional-genome.mjs';
export const TARGET_WORDS=21;
function projectTriple(graph,anchors,scores,syllables,cap,floor){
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

// Combine disjoint rooted graphs; concatenate independently grounded events
// using screened temporal connectives, with no connector as a fragment root.
export function compoundEvents(graphs,connectors,maxWords=TARGET_WORDS){
 assert.ok(Number.isInteger(maxWords)&&maxWords>=3&&maxWords<=TARGET_WORDS);
 if(!graphs.length)return null;
 const roots=new Set(),base={r:{accept:false,edges:[]}};
 for(const [i,g] of graphs.entries()){
  const name=k=>'g'+i+'-'+k;
  for(const e of g.nodes[g.start].edges){
   for(const w of e.words){assert.ok(!roots.has(w));roots.add(w);}
   base.r.edges.push({words:e.words,to:name(e.to)});
  }
  for(const [id,n] of Object.entries(g.nodes))if(id!==g.start)base[name(id)]={accept:n.accept,edges:n.edges.map(e=>({words:e.words,to:name(e.to)}))};
 }
 assert.ok(connectors.every(w=>!roots.has(w)));
 const copies=connectors.length?1+Math.floor((maxWords-3)/4):1,nodes={};
 for(let i=0;i<copies;i++)for(const [id,n] of Object.entries(base)){
  const edges=n.edges.map(e=>({words:e.words,to:i+'-'+e.to}));
  if(n.accept&&i+1<copies)edges.push({words:connectors,to:(i+1)+'-r'});
  nodes[i+'-'+id]={accept:n.accept,edges};
 }
 if(Object.keys(nodes).length>1024||Object.values(nodes).some(n=>n.edges.length>256))return null;
 return {start:'0-r',nodes};
}
export function branchingCounts(opening,radices,max=512){
 const d=[1n],patterns=[1n];
 for(let w=1;w<=max;w++){
  d.push(radices.reduce((n,[l,m])=>n+m*(d[w-l]??0n),0n));
  patterns.push(radices.reduce((n,[l])=>n+(patterns[w-l]??0n),0n));
 }
 return {total:d.map((_,w)=>opening[0]*(d[w-2]??0n)+opening[1]*(d[w-3]??0n)),patterns:patterns.map((_,w)=>(opening[0]>0n?patterns[w-2]??0n:0n)+(opening[1]>0n?patterns[w-3]??0n:0n))};
}
export function buildBranching(built,allowed,anchors,scores,syllables,cap,floor){
 const root=built.resource.stories[0].states[0],ids=new Set(root.edges.map(e=>e.grammar));
 const openings=built.resource.sentences.filter(s=>ids.has(s.id));
 // Prevent an optional third opening word from also starting a tail.
 const reserved=new Set();
 for(const s of openings)for(const n of Object.values(s.graph.nodes))if(n.accept)for(const e of n.edges)for(const w of e.words)reserved.add(w);
 const connectors=['then','before','while'].filter(w=>allowed.has(w)&&scores.has(w)&&scores.get(w)>=floor&&syllables.has(w));
 const banned=new Set([...reserved,...connectors]);
 const filterRoot=(g,keep)=>pruneLanguage({start:g.start,nodes:{...g.nodes,[g.start]:{...g.nodes[g.start],edges:g.nodes[g.start].edges.map(e=>({...e,words:e.words.filter(keep)})).filter(e=>e.words.length)}}});
 const triples=[];
 for(const s of openings){
  const g=filterRoot(s.graph,w=>!banned.has(w));
  if(!g)continue;
  const t=projectTriple(g,anchors,scores,syllables,cap+2,floor);
  if(t)triples.push(t);
 }
 const compound=compoundEvents(triples,connectors),tripleRoots=new Set(compound?compound.nodes[compound.start].edges.flatMap(e=>e.words):[]);
 if(!compound)return {resource:null,reason:'no-representable-event-language',connectors};
 const pairs=[];
 for(const s of built.resource.sentences.filter(s=>built.membership.global.includes(s.id))){
  const g=filterRoot(s.graph,w=>!banned.has(w)&&!tripleRoots.has(w));
  if(g)pairs.push({id:s.id,graph:g});
 }
 if(!pairs.length)return {resource:null,reason:'no-disjoint-grounded-pairs',connectors};
 const tails=[...pairs,{id:'branching-events',graph:compound}],byLength=new Map();
 for(const s of tails)for(const row of compileCountedGrammar(s.id,s.graph).rows)byLength.set(row.words,(byLength.get(row.words)??0n)+row.capacity);
 const radices=[...byLength].sort((a,b)=>a[0]-b[0]);
 const resource={sentences:[...openings,...tails],stories:[{id:'story',states:[root,{accept:true,edges:tails.map(s=>({grammar:s.id,to:1,maxWords:s.id==='branching-events'?TARGET_WORDS:2}))}]}]};
 const size=resourceSize(resource),receipt={size,connectors,radices:radices.map(([w,n])=>[w,String(n)]),maxTransitions:Math.max(root.edges.length,tails.length)};
 if(resource.sentences.length>160||receipt.maxTransitions>16||size.tokenOccurrences>XL_RESOURCE_LIMITS.tokenOccurrences||size.jsonChars>XL_RESOURCE_LIMITS.jsonChars)return {resource:null,reason:'branching-resource-budget',...receipt};
 const {total,patterns}=branchingCounts(openingMass(resource),radices);
 assert.deepEqual(counts(resource,512),total);
 return {resource,total,patterns,reason:null,...receipt};
}
export function inspectBranching(path,clauses,anchors,connectors){
 assert.equal(path.length,clauses.length);
 for(const [i,ws] of clauses.entries()){
  if(!i)continue;
  if(path[i]!=='branching-events'){assert.equal(ws.length,2);assert.ok(ws.some(w=>anchors.has(w)));continue;}
  assert.ok(ws.length>=3&&ws.length<=TARGET_WORDS&&(ws.length-3)%4===0);
  for(let j=0;j<ws.length;j+=4){
   if(j)assert.ok(connectors.includes(ws[j-1]));
   assert.ok(ws.slice(j,j+3).some(w=>anchors.has(w)));
  }
 }
 return clauses.map(ws=>ws.length).join('-');
}
