import test from 'node:test';
import assert from 'node:assert/strict';
import {countDistinct,verifyDistinct,createStreamedErasureRecovery,STREAMED_ERASURE_LIMIT} from '../experiments/mnemonic/stateful-parity-streamed-erasure.mjs';
import {createCachedExtendedErasureRecovery} from '../experiments/mnemonic/stateful-parity-cached-decoder.mjs';
import {compileGenome,LARGE_SCHEMA} from '../experiments/mnemonic/functional-genome.mjs';
import {makeSeed} from '../experiments/mnemonic/functional-seeds.mjs';
import {makeFixedSeed} from '../experiments/mnemonic/functional-founders.mjs';
test('streamed verification preflights complete count, then exhausts or rejects ambiguity',()=>{
 const factory=function*(){yield ['a'];yield ['b'];yield ['c'];};
 let calls=0;const decode=ws=>{calls++;return ws[0]==='b'?{tag:'some',value:'aa'}:{tag:'none'};};
 assert.deepEqual(countDistinct(factory,2),{count:3,exact:false});
 assert.deepEqual(verifyDistinct(factory,decode,2),{status:'budget',examinedCandidates:0,candidateLowerBound:3});assert.equal(calls,0);
 assert.deepEqual(verifyDistinct(factory,decode,3),{status:'repaired-payload',payload:'aa',examinedCandidates:3,candidateCount:3});
 assert.deepEqual(verifyDistinct(factory,ws=>({tag:'some',value:ws[0]}),3),{status:'payload-ambiguous',examinedCandidates:2,candidateCount:3});
 assert.deepEqual(verifyDistinct(factory,()=>({tag:'none'}),3),{status:'no-valid-payload',examinedCandidates:3,candidateCount:3});
 assert.throws(()=>countDistinct(factory,STREAMED_ERASURE_LIMIT+1));
});
test('actual certified genome agrees with cached recovery under the same cap',()=>{
 const tokens=Array.from({length:512},(_,i)=>'w'+String.fromCharCode(97+Math.floor(i/26))+String.fromCharCode(97+i%26));
 const g={start:'r',nodes:{r:{accept:false,edges:[{words:tokens,to:'s'}]},s:{accept:false,edges:[{words:tokens,to:'e'}]},e:{accept:true,edges:[]}}};
 const resource={sentences:[{id:'pair',graph:g}],stories:[{id:'story',states:[{accept:false,edges:[{grammar:'pair',to:1,maxWords:2}]},{accept:true,edges:[{grammar:'pair',to:1,maxWords:2}]}]}]};
 const genome=makeFixedSeed({source:{...makeSeed(),schema:LARGE_SCHEMA,resources:resource},checkBytes:4,placement:'prefix',multiplier:17,spread:true,literalCapacity:true});
 const c=compileGenome(genome),payload='ab'.repeat(32),words=c.run('encode',[payload]).value.value.replaceAll('.','').toLowerCase().split(' ');
 const erased=words.slice(1).join(' ');
 for(const cap of [511,512,16384]){
  const cached=createCachedExtendedErasureRecovery(genome,32,{maxCandidates:cap}),streamed=createStreamedErasureRecovery(genome,32,{maxCandidates:cap});
  for(const opts of [{position:0},{position:null},{position:null,hint:{prefix:words[0],length:words[0].length}}]){
   assert.deepEqual(streamed.recover(erased,opts),cached.recover(erased,opts));
  }
 }
 assert.throws(()=>createStreamedErasureRecovery(genome,32,{maxCandidates:STREAMED_ERASURE_LIMIT+1}));
});
