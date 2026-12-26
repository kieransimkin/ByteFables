// Offline pair-cell deletion and scene-opening diversity. No change to
// the deterministic ranker, checksum, or registered codebooks.
import {compileCountedGrammar} from './counted-grammar.mjs';
import {pruneLanguage} from './grammar-language-policy.mjs';
const copy=x=>JSON.parse(JSON.stringify(x));
function groups(graph){
 const by=new Map();
 for(const e of graph.nodes[graph.start].edges){
  if(!by.has(e.to))by.set(e.to,[]);
  by.get(e.to).push(...e.words);
 }
 return [...by].map(([to,words])=>({to,words}));
}
function fresh(graph,prefix){
 let i=0;while(Object.hasOwn(graph.nodes,prefix+i))i++;return prefix+i;
}
export function capacityThrough(rows,W){
 if(!Number.isSafeInteger(W)||W<1||W>1024)throw Error('Invalid word budget');
 const c=[1n];let total=0n;
 for(let w=1;w<=W;w++){
  let n=0n;for(const r of rows)if(r.words<=w)n+=r.capacity*c[w-r.words];
  c.push(n);total+=n;
 }
 return total;
}
export function twoWordReserve(graph,W=24,bits=288){
 if(!Number.isSafeInteger(bits)||bits<1||bits>2304)throw Error('Invalid bit budget');
 const rows=compileCountedGrammar('pair-reserve',graph).rows.map(r=>({words:r.words,capacity:r.capacity}));
 const target=1n<<BigInt(bits),pair=rows.find(r=>r.words===2);
 if(!pair||capacityThrough(rows,W)<target)throw Error('Source lacks required capacity or two-word class');
 const before=pair.capacity;let lo=0n,hi=before;
 while(lo<hi){const mid=(lo+hi)/2n;pair.capacity=mid;if(capacityThrough(rows,W)>=target)hi=mid;else lo=mid+1n;}
 return {before,minimum:lo,removable:before-lo};
}
// Choose bounded groups of second words, conditioned on the set of first
// words sharing their original destination. Score sampled pairs, not
// millions of individual accepted texts. Deletion granularity is one
// second word across that whole root group.
export function prunePairCells(source,budget,score,{chunk=128,samples=8}={}){
 if(typeof budget!=='bigint'||budget<0n||typeof score!=='function'||!Number.isSafeInteger(chunk)||chunk<1||chunk>1024||!Number.isSafeInteger(samples)||samples<1||samples>32)throw Error('Invalid pair cell parameters');
 const before=compileCountedGrammar('pair-source',source),cells=[];
 let rng=0x50414952;
 function next(n){rng=(Math.imul(rng,1664525)+1013904223)>>>0;return Math.floor(rng/4294967296*n);}
 for(const {to,words:first} of groups(source)){
  const edges=source.nodes[to].edges;
  for(const [index,e] of edges.entries()){
   if(!source.nodes[e.to].accept)continue;
   // Word order is preserved in the final graph. Chunking a sorted
   // vocabulary is a deterministic, coarse proposal, not pair ranking.
   const sorted=[...e.words].sort();
   for(let start=0;start<sorted.length;start+=chunk){
    const second=sorted.slice(start,start+chunk);
    let total=0;
    for(let j=0;j<samples;j++){
     const value=score(first[next(first.length)],second[next(second.length)]);
     if(!Number.isFinite(value))throw Error('Non-finite pair score');total+=value;
    }
    cells.push({to,index,second,roots:BigInt(first.length),quality:total/samples,ordinal:cells.length});
    if(cells.length>16384)throw Error('Pair cell work budget exceeded');
   }
  }
 }
 cells.sort((a,b)=>a.quality-b.quality||a.ordinal-b.ordinal);
 let remaining=budget;const drops=new Map();let used=0;
 for(const c of cells){
  if(remaining<c.roots)continue;
  const n=Number(remaining/c.roots<BigInt(c.second.length)?remaining/c.roots:BigInt(c.second.length));
  if(!n)continue;
  if(!drops.has(c.to))drops.set(c.to,new Map());
  const by=drops.get(c.to);
  if(!by.has(c.index))by.set(c.index,new Set());
  for(const w of c.second.slice(0,n))by.get(c.index).add(w);
  remaining-=BigInt(n)*c.roots;used++;
  if(remaining===0n)break;
 }
 const graph=copy(source),redirect=new Map(),nonaccepting=new Map();
 function clearAcceptance(id){
  if(!graph.nodes[id].edges.length)return null;
  if(!nonaccepting.has(id)){
   const n=fresh(graph,'pairtail');graph.nodes[n]={...copy(graph.nodes[id]),accept:false};nonaccepting.set(id,n);
  }
  return nonaccepting.get(id);
 }
 for(const [to,by] of drops){
  const node=copy(source.nodes[to]),edges=[];
  for(const [index,e] of node.edges.entries()){
   const drop=by.get(index);
   if(!drop){edges.push(e);continue;}
   const keep=e.words.filter(w=>!drop.has(w)),removed=e.words.filter(w=>drop.has(w));
   if(keep.length)edges.push({to:e.to,words:keep});
   const tail=clearAcceptance(e.to);
   if(tail!==null&&removed.length)edges.push({to:tail,words:removed});
  }
  const id=fresh(graph,'pairhead');graph.nodes[id]={accept:node.accept,edges};redirect.set(to,id);
 }
 for(const e of graph.nodes[graph.start].edges)if(redirect.has(e.to))e.to=redirect.get(e.to);
 const pruned=pruneLanguage(graph);
 if(!pruned)throw Error('Pair pruning removed every path');
 const after=compileCountedGrammar('pair-pruned',pruned);
 const counts=g=>new Map(g.rows.map(r=>[r.words,r.capacity]));
 const a=counts(before),b=counts(after),removed=budget-remaining;
 for(const n of new Set([...a.keys(),...b.keys()])){
  if((a.get(n)??0n)-(b.get(n)??0n)!==(n===2?removed:0n))throw Error('Pair deletion changed the wrong length class');
 }
 return {graph:pruned,removed,unspent:remaining,scoredCells:cells.length,usedCells:used};
}
function suffixCounter(graph){
 const memo=new Map();
 function count(id,n){
  if(n===0)return graph.nodes[id].accept?1n:0n;
  const key=id+':'+n;if(memo.has(key))return memo.get(key);
  let value=0n;for(const e of graph.nodes[id].edges)value+=BigInt(e.words.length)*count(e.to,n-1);
  memo.set(key,value);return value;
 }
 return count;
}
// Exact first-word concentration for a uniformly drawn sentence of one
// length. Not a distributional claim about encoded stories or human recall.
export function openingDistribution(graph,length){
 if(!Number.isSafeInteger(length)||length<2||length>64)throw Error('Invalid scene length');
 compileCountedGrammar('opening-distribution',graph);
 const count=suffixCounter(graph);
 const rows=groups(graph).map(g=>({...g,continuations:count(g.to,length-1)})).filter(g=>g.continuations>0n);
 const total=rows.reduce((s,r)=>s+BigInt(r.words.length)*r.continuations,0n);
 const words=rows.reduce((s,r)=>s+r.words.length,0);
 if(!total)return {length,total:'0',rootWords:0,median:'0',max:'0',collision:null};
 const sorted=[...rows].sort((a,b)=>a.continuations<b.continuations?-1:a.continuations>b.continuations?1:0);
 let seen=0,median=0n;for(const r of sorted){seen+=r.words.length;if(seen*2>=words){median=r.continuations;break;}}
 const max=sorted.at(-1).continuations;
 // Compute probabilities as ratios of bounded integers to avoid BigInt
 // to Number overflow for very large finite grammars.
 const ratio=(a,b)=>Number(a*1000000000000000n/b)/1e15;
 const collision=rows.reduce((s,r)=>s+r.words.length*ratio(r.continuations,total)**2,0);
 return {length,total:total.toString(),rootWords:words,median:median.toString(),max:max.toString(),collision};
}
// Heuristic throttling: clone only high-mass root destinations and
// thin their next-token choices. The median multiple is a proposal
// parameter, not a guaranteed cap (single-token edges can remain).
export function throttleOpenings(source,length,multiple,rank){
 if(!Number.isSafeInteger(multiple)||multiple<1||multiple>64||typeof rank!=='function')throw Error('Invalid opening throttle');
 const before=openingDistribution(source,length);
 if(before.total==='0')throw Error('No scene of requested length');
 const target=BigInt(before.median)*BigInt(multiple),count=suffixCounter(source),graph=copy(source),redirect=new Map();
 let changed=0,removedChoices=0;
 for(const {to} of groups(source)){
  const mass=count(to,length-1);
  if(mass<=target)continue;
  const node=copy(source.nodes[to]);
  for(const e of node.edges){
   if(count(e.to,length-2)===0n)continue;
   const keep=Math.max(1,Number(BigInt(e.words.length)*target/mass));
   if(keep>=e.words.length)continue;
   const ranked=e.words.map(w=>({w,s:rank(w)}));
   if(ranked.some(r=>!Number.isFinite(r.s)))throw Error('Non-finite opening rank');
   ranked.sort((a,b)=>b.s-a.s||(a.w<b.w?-1:a.w>b.w?1:0));
   const allowed=new Set(ranked.slice(0,keep).map(r=>r.w));
   removedChoices+=e.words.length-keep;e.words=e.words.filter(w=>allowed.has(w));
  }
  if(JSON.stringify(node)===JSON.stringify(source.nodes[to]))continue;
  const id=fresh(graph,'scenehead');graph.nodes[id]=node;redirect.set(to,id);changed++;
 }
 for(const e of graph.nodes[graph.start].edges)if(redirect.has(e.to))e.to=redirect.get(e.to);
 const pruned=pruneLanguage(graph);
 if(!pruned)throw Error('Opening throttle removed every path');
 return {graph:pruned,changed,removedChoices,before,after:openingDistribution(pruned,length)};
}
export function storyDiversity(text){
 if(typeof text!=='string'||!text.length)throw Error('Invalid story');
 const scenes=text.split('. ').map(s=>s.toLowerCase().match(/[a-z]+/g)??[]).filter(ws=>ws.length);
 if(!scenes.length)throw Error('Empty story');
 const words=scenes.flat(),openings=scenes.map(ws=>ws[0]);
 const uniqueOpeningFraction=new Set(openings).size/openings.length;
 const uniqueWordFraction=new Set(words).size/words.length;
 let adjacentOverlap=0;
 for(let i=1;i<scenes.length;i++){
  const a=new Set(scenes[i-1]),b=new Set(scenes[i]);
  adjacentOverlap+=[...a].filter(w=>b.has(w)).length/new Set([...a,...b]).size;
 }
 return {uniqueOpeningFraction,uniqueWordFraction,adjacentOverlap:adjacentOverlap/Math.max(1,scenes.length-1)};
}
