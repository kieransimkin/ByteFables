import test from 'node:test';
import assert from 'node:assert/strict';
import {combinedCount,combinedProject,combinedFrontier} from '../experiments/mnemonic/glimmerfable-combined-tail-projection.mjs';
import {compileCountedGrammar} from '../experiments/mnemonic/counted-grammar.mjs';
import {frontier} from '../experiments/mnemonic/glimmerfable-syllable-budget.mjs';
const word=(prefix,n)=>prefix+String.fromCharCode(97+Math.floor(n/26),97+n%26);
function build(n,shared){
 const nodes={r:{accept:false,edges:[]},end:{accept:true,edges:[]}},scores=new Map(),syllables=new Map();
 const add=(w,k,score=300)=>{scores.set(w,score);syllables.set(w,k);return w;};
 for(let i=0;i<n;i++){
  const first=[add(word('a',i),1),add(word('b',i),2)];
  const second=[add(shared?'common':word('c',i),1),add(word('d',i),2,250)];
  const id='s'+i;nodes.r.edges.push({words:first,to:id});nodes[id]={accept:false,edges:[{words:second,to:'end'}]};
 }
 return {graph:{start:'r',nodes},scores,syllables};
}
test('joint projection matches exhaustive pair language at every cap and floor',()=>{
 const {graph,scores,syllables}=build(4,true),row=compileCountedGrammar('source',graph).rows[0];
 const all=Array.from({length:Number(row.capacity)},(_,i)=>row.unrankWords(BigInt(i)));
 for(const cap of [2,3,4,5,6])for(const floor of [0,250,251,300,301]){
  const expected=all.filter(ws=>ws.every(w=>scores.get(w)>=floor)&&ws.reduce((n,w)=>n+syllables.get(w),0)<=cap).map(ws=>ws.join(' ')).sort();
  const p=combinedProject(graph,scores,syllables,cap,floor);
  assert.equal(combinedCount(graph,scores,syllables,cap,floor),BigInt(expected.length));
  assert.equal(p.capacity,BigInt(expected.length));assert.equal(p.reason,null);
  if(!expected.length){assert.equal(p.graph,null);continue;}
  const r=compileCountedGrammar('projected',p.graph).rows[0];
  assert.deepEqual(Array.from({length:Number(r.capacity)},(_,i)=>r.unrankWords(BigInt(i)).join(' ')).sort(),expected);
 }
});
test('more than 256 naive edges collapse by exact suffix equality',()=>{
 const {graph,scores,syllables}=build(130,true);
 compileCountedGrammar('source',graph);
 const p=combinedProject(graph,scores,syllables,3,0);
 assert.equal(p.rootEdges,131);assert.equal(p.capacity,390n);assert.ok(p.graph);
});
test('truly excessive distinct suffixes are counted but never emitted as a valid graph',()=>{
 const {graph,scores,syllables}=build(129,false);
 compileCountedGrammar('source',graph);
 const p=combinedProject(graph,scores,syllables,3,0);
 assert.equal(p.rootEdges,258);assert.equal(p.capacity,387n);assert.equal(p.graph,null);assert.equal(p.reason,'distinct-root-edge-limit');
 const filtered=combinedProject(graph,scores,syllables,3,251);
 assert.equal(filtered.rootEdges,129);assert.equal(filtered.capacity,258n);assert.ok(filtered.graph);
 const cap6=combinedProject(graph,scores,syllables,6,0);
 assert.equal(cap6.rootEdges,129);assert.equal(cap6.capacity,516n);assert.ok(cap6.graph);
});
test('joint count frontier agrees with existing projection frontier on representable input',()=>{
 const {graph,scores,syllables}=build(4,true),graphs={global:graph,unrestricted:graph,'early-anchor':graph};
 const opening=[1n<<260n,1n<<268n],words=[6,7];
 const expected=frontier(graphs,scores,syllables,opening,words,8,'one-per-two').rows;
 assert.deepEqual(combinedFrontier(graphs,scores,syllables,opening,words,8,'one-per-two'),expected);
});
