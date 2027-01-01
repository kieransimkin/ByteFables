import test from 'node:test';
import assert from 'node:assert/strict';
import {resources,themeGraph,themeCounts,makeTrace,fixtures,THEMES} from '../experiments/mnemonic/glimmerfable-theme-continuity.mjs';
import {reviewedDiligentGraph} from '../experiments/mnemonic/reviewed-source.mjs';
const first=reviewedDiligentGraph({triplesOnly:true}),tail=reviewedDiligentGraph();
test('opening chooses exactly one group and only that group remains reachable',()=>{
 const r=resources(first,tail);
 assert.equal(r.sentences.length,6);
 assert.equal(r.stories[0].states.length,4);
 const seen=new Set();
 for(const t of THEMES){
  const g=themeGraph(first,t);
  assert.deepEqual(g.nodes[g.start].edges.map(e=>e.to),[t+'-action']);
  for(const w of g.nodes[g.start].edges[0].words){assert.ok(!seen.has(w));seen.add(w);}
 }
 assert.throws(()=>themeGraph(first,'unknown'));
});
test('same theme accepted, cross-theme continuation rejected',()=>{
 const r=resources(first,tail),trace=makeTrace(r);
 const sentence=(graph)=>{
  let n=graph.start;const words=[];
  while(!graph.nodes[n].accept){
   const e=graph.nodes[n].edges[0];words.push(e.words[0]);n=e.to;
  }
  const text=words.join(' ');return text[0].toUpperCase()+text.slice(1)+'.';
 };
 for(const theme of THEMES){
  const a=sentence(themeGraph(first,theme)),b=sentence(themeGraph(tail,theme));
  assert.equal(trace(a+' '+b),theme);
  for(const other of THEMES.filter(t=>t!==theme)){
   const c=sentence(themeGraph(first,other));
   // A triple from another disjoint actor group cannot be a tail of this group.
   assert.equal(trace(a+' '+c),null);
  }
  assert.equal(trace(a.slice(0,-1)),null);
 }
});
test('capacity counts keep theme choices correlated, not independent per clause',()=>{
 const r=resources(first,first),{counts,byTheme}=themeCounts(r,9);
 const n=THEMES.map(t=>BigInt(byTheme[t].first[0].capacity));
 assert.equal(counts[0],0n);assert.equal(counts[3],n.reduce((a,b)=>a+b,0n));
 assert.equal(counts[6],n.reduce((a,b)=>a+b*b,0n));
 assert.equal(counts[9],n.reduce((a,b)=>a+b**3n,0n));
 assert.equal(counts[4],0n);assert.ok(counts[6]<counts[3]**2n);
});
test('fresh public fixtures are deterministic and limited to two target widths',()=>{
 const f=fixtures();assert.equal(f.length,16);assert.deepEqual(f,fixtures());
 assert.equal(new Set(f.map(x=>x.payload)).size,16);
 for(const r of f)assert.equal(r.payload.length,2*r.bytes);
});
