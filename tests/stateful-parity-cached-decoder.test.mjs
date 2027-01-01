import test from 'node:test';
import assert from 'node:assert/strict';
import {compileGenome,LARGE_SCHEMA} from '../experiments/mnemonic/functional-genome.mjs';
import {makeSeed} from '../experiments/mnemonic/functional-seeds.mjs';
import {makeFixedSeed} from '../experiments/mnemonic/functional-founders.mjs';
import {canonicalParity} from '../experiments/mnemonic/stateful-parity-lexical-recovery.mjs';
import {createExtendedErasureRecovery,EXTENDED_ERASURE_LIMIT} from '../experiments/mnemonic/stateful-parity-erasure.mjs';
import {createCachedParityDecoder,createCachedExtendedErasureRecovery,RANK_CACHE_LIMIT} from '../experiments/mnemonic/stateful-parity-cached-decoder.mjs';
const tokens=Array.from({length:512},(_,i)=>'w'+String.fromCharCode(97+Math.floor(i/26))+String.fromCharCode(97+i%26));
const pair=(a,b)=>({start:'r',nodes:{r:{accept:false,edges:[{words:a,to:'s'}]},s:{accept:false,edges:[{words:b,to:'e'}]},e:{accept:true,edges:[]}}});
const resource={sentences:[{id:'opening',graph:pair(tokens,tokens)},{id:'anchor',graph:pair(tokens.slice(0,256),tokens)},{id:'defer',graph:pair(tokens.slice(256),tokens)},{id:'free',graph:pair(tokens,tokens)}],stories:[{id:'story',states:[
 {accept:false,edges:[{grammar:'opening',to:1,maxWords:2}]},
 {accept:true,edges:[{grammar:'anchor',to:1,maxWords:2},{grammar:'defer',to:2,maxWords:2}]},
 {accept:false,edges:[{grammar:'anchor',to:1,maxWords:2}]}
]}]};
const build=(checkBytes,extra={})=>makeFixedSeed({source:{...makeSeed(),schema:LARGE_SCHEMA,resources:resource},checkBytes,placement:'prefix',multiplier:17,spread:true,literalCapacity:true,...extra});
test('cached rank and native frame verification agree with canonical VM across widths and invalid candidates',()=>{
 for(const checkBytes of [1,2,3,4]){
  const genome=build(checkBytes),c=compileGenome(genome);
  for(const size of [32,33]){
   const decoder=createCachedParityDecoder(genome,size),s=decoder.session(),payload='ab'.repeat(size);
   const words=c.run('encode',[payload]).value.value.replaceAll('.','').toLowerCase().split(' ');
   const checksum=c.run('checksum',[payload]).value;
   assert.equal(s.rankWords(words),c.run('mapRank',[BigInt(size),BigInt('0x'+checksum+payload)]).value);
   assert.deepEqual(s.decodeWords(words),{tag:'some',value:payload});
   for(const w of tokens){
    const ws=[w,...words.slice(1)];
    assert.deepEqual(s.decodeWords(ws),c.run('decode',[canonicalParity(ws,words.length)]).value);
   }
   const invalid=['unknown',...words.slice(1)];
   assert.equal(s.rankWords(invalid),null);
   assert.deepEqual(s.decodeWords(invalid),{tag:'none'});
   assert.deepEqual(s.decodeWords(words.slice(1)),{tag:'none'});
   assert.ok(s.stats().hits>0&&s.stats().entries<=RANK_CACHE_LIMIT);
   assert.deepEqual(decoder.session().stats(),{hits:0,misses:0,entries:0});
  }
 }
});
test('full AST match rejects other certified exact-length families',()=>{
 for(const extra of [{placement:'suffix'},{multiplier:5},{literalCapacity:false},{literalCapacity:false,spread:false}]){
  assert.throws(()=>createCachedParityDecoder(build(2,extra),32),/Unsupported exact program/);
 }
});
test('cached recovery matches ordinary extended recovery and respects bounds',()=>{
 const genome=build(4),c=compileGenome(genome),payload='cd'.repeat(32),words=c.run('encode',[payload]).value.value.replaceAll('.','').toLowerCase().split(' ');
 const erased=words.slice(1).join(' '),opts={position:0};
 for(const maxCandidates of [511,512]){
  const ordinary=createExtendedErasureRecovery(genome,32,{maxCandidates});
  const cached=createCachedExtendedErasureRecovery(genome,32,{maxCandidates});
  const expected=ordinary.recover(erased,opts),actual=cached.recover(erased,opts);
  assert.deepEqual(actual.result,expected);
  if(maxCandidates===511)assert.deepEqual(actual.stats,{hits:0,misses:0,entries:0});
  else assert.ok(actual.stats.hits>0);
 }
 assert.throws(()=>createCachedExtendedErasureRecovery(genome,32,{maxCandidates:EXTENDED_ERASURE_LIMIT+1}));
});
