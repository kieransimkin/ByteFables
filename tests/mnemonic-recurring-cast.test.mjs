import test from 'node:test';
import assert from 'node:assert/strict';
import {castGraph,actorCapacities,castDiagnostics} from '../experiments/mnemonic/recurring-cast.mjs';
import {compileCountedGrammar} from '../experiments/mnemonic/counted-grammar.mjs';
import {checkLanguageInclusion} from '../experiments/mnemonic/grammar-language-policy.mjs';
const graph={start:'root',nodes:{root:{accept:false,edges:[{words:['the'],to:'article'},{words:['golden','brave'],to:'actor'},{words:['robots','dolls'],to:'action'},{words:['paint'],to:'object'}]},
 article:{accept:false,edges:[{words:['golden','brave'],to:'singular'},{words:['robot'],to:'action'}]},singular:{accept:false,edges:[{words:['robot'],to:'action'}]},
 actor:{accept:false,edges:[{words:['robots','dolls'],to:'action'}]},action:{accept:false,edges:[{words:['saved','helped'],to:'object'}]},
 object:{accept:false,edges:[{words:['cats','dogs'],to:'end'},{words:['tiny'],to:'target'}]},target:{accept:false,edges:[{words:['cats','dogs'],to:'end'}]},end:{accept:true,edges:[]}}};
const profile={modifiers:['golden','brave'],groups:[{id:'object',actors:['robots','dolls'],singular:{actors:['robot']}}]};
function texts(g){return compileCountedGrammar('test',g).rows.flatMap(r=>Array.from({length:Number(r.capacity)},(_,i)=>r.unrankWords(BigInt(i)).join(' '))).sort();}
test('cast projection retains exactly declared subject paths, never imperative roots',()=>{
 const g=castGraph(graph,profile,['robots','robot']);
 const expected=texts(graph).filter(s=>/^(?:(?:the )?(?:golden |brave )?)robots? /.test(s));
 assert.deepEqual(texts(g),expected);assert.ok(checkLanguageInclusion(g,[graph]).included);
 assert.throws(()=>castGraph(graph,profile,['paint']),/Invalid declared cast/);
});
test('prefix multiplicity actor counts match independently projected exact grammars',()=>{
 const result=actorCapacities(graph,profile,[4,5]);
 for(const row of result.actors){
  const compiled=compileCountedGrammar('cast',castGraph(graph,profile,[row.word]));
  for(const w of [4,5])assert.equal(row.counts[w],compiled.rows.find(r=>r.words===w)?.capacity??0n);
 }
 assert.equal(result.actors.length,3);
});
test('exact recurring subject diagnostic and pigeonhole invariant',()=>{
 const text='Golden robots saved cats. Robots helped dogs. Brave dolls saved cats. Robots helped tiny dogs.';
 const r=castDiagnostics(text,profile,['robots','dolls']);assert.equal(r.distinctActors,2);assert.equal(r.dominantActorFraction,.75);assert.equal(r.sameActorAdjacent,1);
 assert.throws(()=>castDiagnostics(text,profile,['dolls']),/out-of-cast/);
});
