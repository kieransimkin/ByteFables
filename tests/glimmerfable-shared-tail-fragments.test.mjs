import test from 'node:test';
import assert from 'node:assert/strict';
import {shareTailFragments} from '../experiments/mnemonic/glimmerfable-shared-tail-fragments.mjs';
import {resourceFor} from '../experiments/mnemonic/glimmerfable-concrete-tail-expansion.mjs';
import {compileCountedGrammar} from '../experiments/mnemonic/counted-grammar.mjs';
import {counts,traceFor} from '../experiments/mnemonic/glimmerfable-bass-ben-stories.mjs';
function graph(groups){
 const nodes={r:{accept:false,edges:[]},end:{accept:true,edges:[]}};
 for(const [first,second] of groups){
  const id='s'+nodes.r.edges.length;
  nodes.r.edges.push({words:first,to:id});nodes[id]={accept:false,edges:[{words:second,to:'end'}]};
 }
 return {start:'r',nodes};
}
const first=['cat','dog'],second=['blue','red','yellow','green','pink','white'];
const graphs={
 global:graph([[['cat'],second],[['dog'],['red']]]),
 unrestricted:graph([[first,second],[['pilot'],['blue','red']]]),
 'early-anchor':graph([[['cat'],second]]),
 'defer-anchor':graph([[['dog'],second],[['pilot'],['blue','red']]])
};
const opening=graph([[['ben'],['danced']]]);
const parent={sentences:[{id:'opening',graph:opening}],stories:[{id:'story',states:[{accept:false,edges:[{grammar:'opening',to:1,maxWords:2}]}]}]};
test('shared fragments preserve each complete logical pair language and story recurrence',()=>{
 for(const mode of ['one-per-two','four-of-ten']){
  const before=resourceFor(parent,graphs,mode),result=shareTailFragments(before);
  assert.ok(result.resource);assert.ok(result.afterTokens<result.beforeTokens);
  assert.deepEqual(result.resource.sentences[0],parent.sentences[0]);
  assert.deepEqual(counts(result.resource,40),counts(before,40));
  const pairs=g=>{const r=compileCountedGrammar('pair',g).rows[0];return Array.from({length:Number(r.capacity)},(_,i)=>r.unrankWords(BigInt(i)).join(' '));};
  for(const [id,parts] of Object.entries(result.membership)){
   const actual=parts.flatMap(p=>pairs(result.resource.sentences.find(s=>s.id===p).graph));
   assert.deepEqual(actual.sort(),pairs(graphs[id]).sort());
  }
  const a=traceFor(before),b=traceFor(result.resource);
  for(const s of ['Ben danced. Cat red.','Ben danced. Dog red.','Ben danced. Dog blue. Cat red.','Ben danced. Pilot blue. Cat red. Cat blue.','Ben danced. Cat blue. Cat red. Dog red.']){
   assert.equal(Boolean(a(s)),Boolean(b(s)),s);
  }
 }
});
test('identical roots with different suffix languages must not share the same fragment',()=>{
 const result=shareTailFragments(resourceFor(parent,graphs,'one-per-two'));
 const shared=result.resource.sentences.filter(s=>s.id.startsWith('tail-shared-'));
 const dog=(s)=>s.graph.nodes[s.graph.start].edges.some(e=>e.words.includes('dog'));
 assert.equal(shared.filter(dog).length,2);
});
