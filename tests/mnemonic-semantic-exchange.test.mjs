import test from 'node:test';
import assert from 'node:assert/strict';
import {createSemanticExchanger,describeExchange,EXCHANGE_OPERATORS,exchangeSummary} from '../experiments/mnemonic/semantic-exchange.mjs';
import {randomSource} from '../experiments/mnemonic/evolve-functional.mjs';
const ref={resources:{sentences:[{graph:{nodes:{a:{edges:[{to:'end',words:['cat','dog','owl','fox']},{to:'other',words:['bat']}]},b:{edges:[{to:'end',words:['cat','dog','owl','hen']}]},end:{edges:[]},other:{edges:[]}}}}]},program:{functions:[]}};
const names=['cat','dog','owl','fox','hen','bat'];
const evidence={schema:'BFL-semantic-embeddings/0',method:'wordnet-verbnet-idf-signed-random-indexing-v0',dimension:64,scale:127,provenance:{embeddedCount:names.length,vocabularyCount:names.length},vectors:Object.fromEntries(names.map((w,i)=>[w,Array.from({length:64},(_,j)=>j===i%3?127:0)]))};
test('reciprocal swap is exact, cardinality preserving and matched',()=>{
 const x=createSemanticExchanger(ref,evidence);assert.equal(x.eligiblePairs,1);
 const [a,b]=EXCHANGE_OPERATORS.map(op=>x.propose(randomSource(123),op));
 assert.deepEqual(a.proposal.samples,b.proposal.samples);
 assert.equal(a.proposal.randomIndex,b.proposal.randomIndex);
 assert.equal(a.proposal.selectedIndex,a.proposal.randomIndex);
 assert.equal(b.proposal.samples[b.proposal.selectedIndex].gain,Math.max(...a.proposal.samples.map(s=>s.gain)));
 assert.deepEqual(a.genome,b.genome);
 const e=describeExchange(ref,a.genome);
 assert.deepEqual(e.edges.map(x=>[x.before,x.after,x.rank,x.words]),[['fox','hen',3,4],['hen','fox',3,4]]);
 assert.equal(e.changedRanks,2);assert.equal(e.shared,3);assert.equal(e.union,5);
 assert.deepEqual(ref.resources.sentences[0].graph.nodes.a.edges[0].words,['cat','dog','owl','fox']);
});
test('reject extra edits, nonreciprocal or duplicate outgoing words',()=>{
 const x=createSemanticExchanger(ref,evidence).propose(randomSource(1),'random-exchange').genome;
 for(const mutate of [g=>g.program.functions.push({}),g=>g.resources.sentences[0].graph.nodes.b.edges[0].words[3]='bat',g=>g.resources.sentences[0].graph.nodes.a.edges[0].words[3]='bat',g=>g.resources.sentences[0].graph.nodes.a.edges[0].words.pop()]){
  const g=structuredClone(x);mutate(g);assert.throws(()=>describeExchange(ref,g));
 }
 assert.equal(describeExchange(ref,ref),null);
});
test('exclude incompatible, low-overlap and duplicate-label exchanges; retain explicit no-op',()=>{
 for(const mutate of [g=>g.resources.sentences[0].graph.nodes.b.edges[0].to='other',g=>g.resources.sentences[0].graph.nodes.b.edges[0].words=['hen','bat'],g=>g.resources.sentences[0].graph.nodes.a.edges[1].words=['hen']]){
  const g=structuredClone(ref);mutate(g);const x=createSemanticExchanger(g,evidence);
  assert.equal(x.eligiblePairs,0);assert.deepEqual(x.propose(randomSource(1),'semantic-exchange'),{genome:g,proposal:{status:'no-eligible-pair',eligiblePairs:0}});
 }
});
test('summary preserves failed slots and null matched effects',()=>{
 const runs=[{seed:1,attempts:EXCHANGE_OPERATORS.map((operator,i)=>({operator,id:String(i),status:i?'rejected':'qualified',proposal:{status:'proposed',samples:[{gain:.1}],selectedIndex:0},mapping:{byWidth:{32:{meanNormalizedDistance:.2},33:{meanNormalizedDistance:.1}}},qualityDeltaByWidth:Object.fromEntries([32,33].map(w=>[w,{coherent:0,recallDistinctiveness:0,semanticDistinctiveness:.01}]))}))}];
 const s=exchangeSummary(runs);assert.equal(s.byOperator['semantic-exchange'].rejected,1);assert.equal(s.contrasts[32].distance.eligible,0);assert.equal(s.contrasts[32].pairs[0].distanceDelta,null);
});

test('pool materialization preserves historical selection and rejects invalid samples',()=>{
 const x=createSemanticExchanger(ref,evidence),p=x.propose(randomSource(123),'random-exchange');
 assert.deepEqual(x.candidateAt(p.proposal,p.proposal.selectedIndex),p.genome);
 for(let i=0;i<16;i++)assert.equal(describeExchange(ref,x.candidateAt(p.proposal,i)).changedRanks,2);
 assert.throws(()=>x.candidateAt(p.proposal,16));
 const bad=structuredClone(p.proposal);bad.samples[0].x='cat';assert.throws(()=>x.candidateAt(bad,0));
});
