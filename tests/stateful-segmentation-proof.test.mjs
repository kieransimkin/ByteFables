import test from 'node:test';
import assert from 'node:assert/strict';
import {wordMachine,proveSegmentation} from '../experiments/mnemonic/stateful-segmentation-proof.mjs';
import {traceFor} from '../experiments/mnemonic/glimmerfable-bass-ben-stories.mjs';
const graph={start:'a',nodes:{a:{accept:false,edges:[{words:['one','two'],to:'b'}]},b:{accept:false,edges:[{words:['one','two'],to:'c'}]},c:{accept:true,edges:[{words:['one','two'],to:'d'}]},d:{accept:true,edges:[]}}};
const resource=g=>({sentences:[{id:'clause',graph:g}],stories:[{id:'story',states:[{accept:true,edges:[{grammar:'clause',to:0,maxWords:3}]}]}]});
const flat=t=>t.toLowerCase().replaceAll('.','');
test('ambiguous language yields shortest conflicting canonical parses',()=>{
 const r=resource(graph),p=proveSegmentation(wordMachine(r));
 assert.equal(p.status,'ambiguous');assert.equal(p.witness.words.length,5);
 assert.notEqual(p.witness.first,p.witness.second);
 const trace=traceFor(r);
 for(const s of [p.witness.first,p.witness.second]){
  assert.ok(trace(s));assert.equal(flat(s),p.witness.words.join(' '));
 }
 assert.equal(proveSegmentation(wordMachine(r),{exactWords:4}).status,'unambiguous');
 assert.equal(proveSegmentation(wordMachine(r),{exactWords:5}).status,'ambiguous');
});
test('disjoint continuation and root tokens establish all-length uniqueness',()=>{
 const g=structuredClone(graph);g.nodes.a.edges[0].words=['one'];g.nodes.c.edges[0].words=['three'];
 const r=resource(g);
 assert.equal(proveSegmentation(wordMachine(r)).status,'unambiguous');
});
test('story phase and acceptance constrain segmentation',()=>{
 const r=resource(graph);
 r.stories[0].states=[{accept:false,edges:[{grammar:'clause',to:1,maxWords:2}]},{accept:true,edges:[{grammar:'clause',to:0,maxWords:3}]}];
 // First clause must have two words; any accepted story alternates two-word and mixed clauses.
 // At seven words there is exactly one accepting segmentation: 2+3+2.
 const nfa=wordMachine(r);
 assert.equal(proveSegmentation(nfa,{exactWords:7}).status,'unambiguous');
 assert.equal(proveSegmentation(nfa,{exactWords:6}).status,'unambiguous');
 assert.equal(proveSegmentation(nfa,{exactWords:11}).status,'ambiguous'); // 2+2+2+3+2 versus 2+3+2+2+2
});
test('budget exhaustion is not a proof',()=>{
 const nfa=wordMachine(resource(graph));
 assert.equal(proveSegmentation(nfa,{maxStates:1}).status,'inconclusive-budget');
 assert.equal(proveSegmentation(nfa,{maxWork:1}).status,'inconclusive-budget');
});
test('exact-length product agrees with independent exhaustive segmentation on small languages',()=>{
 const cases=[resource(graph)];
 const g=structuredClone(graph);g.nodes.a.edges[0].words=['one'];g.nodes.c.edges[0].words=['two'];
 cases.push(resource(g));
 const phase=resource(graph);
 phase.stories[0].states=[{accept:false,edges:[{grammar:'clause',to:1,maxWords:2}]},{accept:true,edges:[{grammar:'clause',to:0,maxWords:3}]}];
 cases.push(phase);
 function strings(n){if(!n)return [[]];return strings(n-1).flatMap(xs=>['one','two'].map(w=>[...xs,w]));}
 function segment(ws,i=0){if(i===ws.length)return [''];return [2,3].flatMap(n=>{
  if(i+n>ws.length)return [];
  const a=ws.slice(i,i+n).join(' '),clause=a[0].toUpperCase()+a.slice(1)+'.';
  return segment(ws,i+n).map(s=>clause+(s?' '+s:''));
 });}
 for(const r of cases){
  const trace=traceFor(r),nfa=wordMachine(r);
  for(let n=1;n<=10;n++){
   const ambiguous=strings(n).some(ws=>segment(ws).filter(s=>trace(s)!==null).length>1);
   const p=proveSegmentation(nfa,{exactWords:n});
   assert.equal(p.status,ambiguous?'ambiguous':'unambiguous');
  }
 }
});

test('one-word accepting prefix can conflict with a two-word clause',()=>{
 const g={start:'r',nodes:{r:{accept:false,edges:[{words:['one'],to:'m'}]},m:{accept:true,edges:[{words:['one'],to:'e'}]},e:{accept:true,edges:[]}}};
 const r=resource(g);r.stories[0].states[0].edges[0].maxWords=2;
 const p=proveSegmentation(wordMachine(r));
 assert.equal(p.status,'ambiguous');assert.equal(p.witness.words.length,2);
 assert.deepEqual(new Set([p.witness.first,p.witness.second]),new Set(['One. One.','One one.']));
 const trace=traceFor(r);assert.ok(trace(p.witness.first));assert.ok(trace(p.witness.second));
});
test('disjoint singleton and pair openings followed by pair tails are unambiguous',()=>{
 const one={start:'r',nodes:{r:{accept:false,edges:[{words:['cue'],to:'e'}]},e:{accept:true,edges:[]}}};
 const pair={start:'r',nodes:{r:{accept:false,edges:[{words:['one','two'],to:'m'}]},m:{accept:false,edges:[{words:['cue','one'],to:'e'}]},e:{accept:true,edges:[]}}};
 const r={sentences:[{id:'cue',graph:one},{id:'pair',graph:pair}],stories:[{id:'story',states:[{accept:false,edges:[{grammar:'cue',to:1,maxWords:1},{grammar:'pair',to:1,maxWords:2}]},{accept:true,edges:[{grammar:'pair',to:1,maxWords:2}]}]}]};
 assert.equal(proveSegmentation(wordMachine(r)).status,'unambiguous');
});
