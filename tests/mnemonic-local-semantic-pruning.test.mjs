import test from 'node:test';
import assert from 'node:assert/strict';
import {createLocalPruner} from '../experiments/mnemonic/local-semantic-pruning.mjs';
const vec=(i,sign=1)=>Array.from({length:64},(_,j)=>j===i?sign:0);
const evidence={schema:'BFL-semantic-embeddings/0',method:'wordnet-verbnet-idf-signed-random-indexing-v0',dimension:64,scale:127,provenance:{embeddedCount:3,vocabularyCount:4},vectors:{pear:vec(0),pair:vec(0),moon:vec(1)}};
const genome={program:{immutable:true},resources:{sentences:[{graph:{nodes:{a:{edges:[{to:'b',words:['pear','pair','moon']}]},b:{edges:[{to:'c',words:['pear']}]}}}}]}};
function rng(last){
 let i=0;
 return n=>{
  const j=i++;if(j===0){assert.equal(n,1);return 0;}
  if(j<=32){const pair=Math.floor((j-1)/2);return j%2?(pair===0?0:2):0;}
  assert.equal(j,33);return last(n);
 };
}
test('same sampled pairs, different weights; single edge and order preserved',()=>{
 const p=createLocalPruner(evidence);
 const semantic=p.propose(genome,rng(n=>{assert.equal(n,116);return 50;}),'local-semantic');
 assert.equal(semantic.proposal.word,'pear');assert.equal(semantic.proposal.partner,'pair');assert.equal(semantic.proposal.selectedCosine,1);assert.equal(semantic.proposal.selectedWeight,101);
 assert.equal(semantic.proposal.knownPairs,16);
 assert.deepEqual(semantic.genome.resources.sentences[0].graph.nodes.a.edges[0].words,['pair','moon']);
 assert.deepEqual(semantic.genome.resources.sentences[0].graph.nodes.b.edges[0].words,['pear']);
 assert.deepEqual(semantic.genome.program,genome.program);
 const random=p.propose(genome,rng(n=>{assert.equal(n,16);return 15;}),'local-random');
 assert.equal(random.proposal.word,'moon');assert.equal(random.proposal.selectedCosine,0);
 assert.deepEqual(genome.resources.sentences[0].graph.nodes.a.edges[0].words,['pear','pair','moon']);
});
test('singleton no-op and missing vectors explicitly reported',()=>{
 const p=createLocalPruner(evidence),g=structuredClone(genome);
 g.resources.sentences[0].graph.nodes.a.edges[0].words=['pear'];
 assert.deepEqual(p.propose(g,()=>{throw Error('no draw')},'local-semantic'),{genome:g,proposal:{status:'no-eligible-type',scope:'local-edge'}});
 g.resources.sentences[0].graph.nodes.a.edges[0].words=['pear','unknown'];
 const x=p.propose(g,()=>0,'local-semantic');assert.equal(x.proposal.selectedCosine,null);assert.equal(x.proposal.knownPairs,0);assert.equal(x.proposal.selectedWeight,1);
 assert.throws(()=>p.propose(genome,()=>-1,'local-random'));
 assert.throws(()=>p.propose(genome,()=>0,'invalid'));
});
