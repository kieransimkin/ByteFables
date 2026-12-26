// Exact restriction to a declared small cast, using the original grammar
// and the same subject-position convention as themed ordering. No actor
// tokens are introduced, and all accepted output remains in the source.
import {compileCountedGrammar} from './counted-grammar.mjs';
import {pruneLanguage} from './grammar-language-policy.mjs';
import {actorOrdering,fieldOrder} from './themed-order.mjs';
const cmp=(a,b)=>a<b?-1:a>b?1:0;
function roles(profile){
 const ordering=actorOrdering(profile),actors=new Set(ordering.keys.split('\n').map(s=>s.split('\t')[0])),mods=new Set(profile.modifiers??[]);
 return {actors,mods,ordering};
}
// States: first token, after article, after modifier, subject found.
// After article the modifier is optional. Every accepted path must have
// a declared subject. A modifier cannot silently count as an actor.
function step(phase,w,mods){
 if(phase===3)return {phase:3};
 if(phase===0&&w==='the')return {phase:1};
 if((phase===0||phase===1)&&mods.has(w))return {phase:2};
 return {phase:3,actor:w};
}
export function castGraph(graph,profile,cast){
 compileCountedGrammar('cast-source',graph);
 const {actors,mods}=roles(profile),allowed=new Set(cast);
 if(!Array.isArray(cast)||!cast.length||cast.length>16||allowed.size!==cast.length||cast.some(w=>!actors.has(w)))throw Error('Invalid declared cast');
 const nodes={},memo=new Map();
 function visit(id,phase){
  const key=id+':'+phase;if(memo.has(key))return memo.get(key);
  if(memo.size>=1024)throw Error('Cast product exceeds node budget');
  const name='c'+memo.size;memo.set(key,name);
  const old=graph.nodes[id],n={accept:old.accept&&phase===3,edges:[]};nodes[name]=n;
  for(const e of old.edges){
   const groups=new Map();
   for(const w of e.words){
    const x=step(phase,w,mods);
    if(x.actor!==undefined&&!allowed.has(x.actor))continue;
    if(!groups.has(x.phase))groups.set(x.phase,[]);
    groups.get(x.phase).push(w);
   }
   for(const [p,words] of groups)n.edges.push({words,to:visit(e.to,p)});
  }
  return name;
 }
 const start=visit(graph.start,0);
 return pruneLanguage({start,nodes});
}
// Exact actor-specific counts, using prefix multiplicity and suffix DP.
// No enumeration of complete sentences or vocabulary-sized products.
export function actorCapacities(graph,profile,widths=[4,5]){
 const compiled=compileCountedGrammar('actor-counts',graph),{actors,mods}=roles(profile),rows=new Map(),memo=new Map();
 if(!Array.isArray(widths)||!widths.length||new Set(widths).size!==widths.length||widths.some(w=>!Number.isSafeInteger(w)||w<1||w>6))throw Error('Invalid scene widths');
 function suffix(id,remaining){
  const key=id+':'+remaining;if(memo.has(key))return memo.get(key);
  const n=graph.nodes[id];let count=remaining===0?(n.accept?1n:0n):0n;
  if(remaining>0)for(const e of n.edges)count+=BigInt(e.words.length)*suffix(e.to,remaining-1);
  memo.set(key,count);return count;
 }
 // Prefixes with equal destination and phase are aggregated, not expanded.
 let work=0;
 for(const width of widths){
  let frontier=new Map([[JSON.stringify([graph.start,0]),1n]]);
  for(let depth=0;depth<Math.min(3,width);depth++){
   const next=new Map();
   for(const [key,multiplicity] of frontier){
    const [id,phase]=JSON.parse(key);
    for(const e of graph.nodes[id].edges)for(const w of e.words){
     if(++work>2000000)throw Error('Actor counting work budget exceeded');
     const x=step(phase,w,mods);
     if(x.actor!==undefined){
      if(!actors.has(x.actor))continue;
      if(!rows.has(x.actor))rows.set(x.actor,Object.fromEntries(widths.map(n=>[n,0n])));
      rows.get(x.actor)[width]+=multiplicity*suffix(e.to,width-depth-1);
     }else{
      const k=JSON.stringify([e.to,x.phase]);next.set(k,(next.get(k)??0n)+multiplicity);
     }
    }
   }
   frontier=next;
  }
 }
 const totals=Object.fromEntries(widths.map(w=>[w,[...rows.values()].reduce((n,r)=>n+r[w],0n)]));
 for(const w of widths)if(totals[w]>(compiled.rows.find(r=>r.words===w)?.capacity??0n))throw Error('Actor partition exceeds source');
 return {actors:[...rows].map(([word,counts])=>({word,counts})).filter(r=>widths.every(w=>r.counts[w]>0n)).sort((a,b)=>cmp(a.word,b.word)),totals};
}
export function castDiagnostics(text,profile,cast=null){
 const o=actorOrdering(profile),f=fieldOrder(o.selectors,o.keys).fields;
 const scenes=text.slice(0,-1).split('. '),xs=scenes.map(f),counts=new Map();
 let adjacent=0;
 for(let i=0;i<xs.length;i++){
  const x=xs[i];if(!x.known||cast&&!cast.includes(x.actor))throw Error('Unrecognised or out-of-cast subject');
  counts.set(x.actor,(counts.get(x.actor)??0)+1);
  if(i&&x.actor===xs[i-1].actor)adjacent++;
 }
 const max=Math.max(...counts.values());
 if(cast&&max<Math.ceil(xs.length/cast.length))throw Error('Cast recurrence invariant');
 return {scenes:xs.length,distinctActors:counts.size,dominantActorFraction:max/xs.length,sameActorAdjacent:adjacent,adjacent:Math.max(0,xs.length-1)};
}
