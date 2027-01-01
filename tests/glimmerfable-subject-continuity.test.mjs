import test from 'node:test';
import assert from 'node:assert/strict';
import {resources,subjectCounts,traceFor,subjectGraph,fixtures,SUBJECTS} from '../experiments/mnemonic/glimmerfable-subject-continuity.mjs';
import {resources as themeResources} from '../experiments/mnemonic/glimmerfable-theme-continuity.mjs';
import {reviewedDiligentGraph} from '../experiments/mnemonic/reviewed-source.mjs';
const first=reviewedDiligentGraph({triplesOnly:true});
const parent=themeResources(first,reviewedDiligentGraph());
const resource=resources(parent);
function sentence(graph){
 let n=graph.start;const words=[];
 while(!graph.nodes[n].accept){const e=graph.nodes[n].edges[0];words.push(e.words[0]);n=e.to;}
 const text=words.join(' ');return text[0].toUpperCase()+text.slice(1)+'.';
}
test('each opening uniquely selects its subject and state within existing resource bounds',()=>{
 assert.equal(resource.sentences.length,12);
 assert.equal(resource.stories[0].states.length,7);
 for(const [theme,subject] of SUBJECTS){
  const graph=resource.sentences.find(s=>s.id===subject+'-first').graph;
  assert.deepEqual(graph.nodes[graph.start].edges.flatMap(e=>e.words),[subject]);
  assert.throws(()=>subjectGraph(graph,theme,'unallocatedsubject'));
 }
});
test('same subject accepted including modifiers; alternate subject in same theme rejected',()=>{
 const trace=traceFor(resource);
 const graph=id=>resource.sentences.find(s=>s.id===id).graph;
 for(const [theme,subject] of SUBJECTS){
  const a=sentence(graph(subject+'-first')),b=sentence(graph(subject+'-tail'));
  assert.deepEqual(trace(a+' '+b),{theme,subject});
  for(const [,other] of SUBJECTS.filter(x=>x[1]!==subject)){
   assert.equal(trace(a+' '+sentence(graph(other+'-first'))),null);
  }
  assert.equal(trace(a.slice(0,-1)),null);
 }
});
test('exact subject-conditioned counts are not an independent choice per clause',()=>{
 const r=resources(themeResources(first,first));
 const {counts,bySubject}=subjectCounts(r,9);
 const n=SUBJECTS.map(([,s])=>BigInt(bySubject[s].first[0].capacity));
 assert.equal(counts[0],0n);assert.equal(counts[3],n.reduce((a,b)=>a+b,0n));
 assert.equal(counts[6],n.reduce((a,b)=>a+b*b,0n));
 assert.equal(counts[9],n.reduce((a,b)=>a+b**3n,0n));
 assert.ok(counts[6]<counts[3]**2n);
});
test('fixed public fixtures are deterministic and distinct',()=>{
 const f=fixtures();assert.equal(f.length,16);assert.deepEqual(f,fixtures());
 assert.equal(new Set(f.map(x=>x.payload)).size,16);
 for(const r of f)assert.equal(r.payload.length,r.bytes*2);
});
