import test from 'node:test';
import assert from 'node:assert/strict';
import {createErasureIndex,createErasureRecovery,createExtendedErasureRecovery,EXTENDED_ERASURE_LIMIT,compileHint} from '../experiments/mnemonic/stateful-parity-erasure.mjs';
import {canonicalParity} from '../experiments/mnemonic/stateful-parity-lexical-recovery.mjs';
import {traceFor} from '../experiments/mnemonic/glimmerfable-bass-ben-stories.mjs';
import {compileGenome,LARGE_SCHEMA} from '../experiments/mnemonic/functional-genome.mjs';
import {makeSeed} from '../experiments/mnemonic/functional-seeds.mjs';
import {makeFixedSeed} from '../experiments/mnemonic/functional-founders.mjs';
const pair=(first,second)=>({start:'r',nodes:{r:{accept:false,edges:[{words:first,to:'s'}]},s:{accept:false,edges:[{words:second,to:'e'}]},e:{accept:true,edges:[]}}});
const triple={start:'r',nodes:{r:{accept:false,edges:[{words:['ben'],to:'s'}]},s:{accept:false,edges:[{words:['red'],to:'t'}]},t:{accept:false,edges:[{words:['cat'],to:'e'}]},e:{accept:true,edges:[]}}};
const resource={sentences:[{id:'opening',graph:pair(['ben'],['cat'])},{id:'triple',graph:triple},{id:'anchor',graph:pair(['red'],['cat','dog'])},{id:'miss',graph:pair(['blue'],['cat','dog'])}],stories:[{id:'story',states:[
 {accept:false,edges:[{grammar:'opening',to:1,maxWords:2},{grammar:'triple',to:1,maxWords:3}]},
 {accept:true,edges:[{grammar:'anchor',to:1,maxWords:2},{grammar:'miss',to:2,maxWords:2}]},
 {accept:false,edges:[{grammar:'anchor',to:1,maxWords:2}]}
]}]};
// Opening roots must be disjoint at the same story state.
resource.sentences[1].graph.nodes.r.edges[0].words=['cat'];
test('exact insertion enumeration matches brute force, including unpaid obligations',()=>{
 const vocab=['ben','cat','dog','red','blue'],trace=traceFor(resource);
 for(const n of [4,5,6,7]){
  const index=createErasureIndex(resource,n);
  // Exhaust small deterministic probe panel, plus every deletion from
  // a valid six/seven-word story.
  const probes=[Array(n-1).fill('cat'),Array(n-1).fill('red')];
  const canonical=n%2?['cat','red','cat']:['ben','cat'];
  canonical.push(...(n>=6?['blue','dog','red','cat']:['red','cat']));
  for(let i=0;i<n;i++)probes.push(canonical.filter((_,j)=>i!==j));
  for(const words of probes){
   const union=new Set();
   for(let pos=0;pos<n;pos++){
    const expected=new Set();
    for(const w of vocab){
     const ws=[...words.slice(0,pos),w,...words.slice(pos)];
     if(trace(canonicalParity(ws,n)))expected.add(ws.join(' '));
    }
    const actual=new Set([...index.insertions(words,pos)].map(ws=>ws.join(' ')));
    assert.deepEqual(actual,expected);
    for(const s of actual)union.add(s);
   }
   assert.deepEqual(new Set([...index.insertions(words)].map(ws=>ws.join(' '))),union);
   assert.deepEqual(index.census(words),{count:union.size,exact:true});
  }
 }
});
test('census is deduplicated, bounded and rejects invalid positions',()=>{
 const index=createErasureIndex(resource,4),words=['ben','cat','red'];
 assert.deepEqual(index.census(words,{position:3}),{count:2,exact:true});
 assert.deepEqual(index.census(words,{position:3,limit:1}),{count:2,exact:false});
 assert.throws(()=>index.census(words,{position:4}));
 assert.throws(()=>index.census(words,{limit:0}));
 assert.throws(()=>index.census(['ben']));
});
test('real certified genome: budget rejects before any checksum decoding',()=>{
 const tokens=Array.from({length:512},(_,i)=>'w'+String.fromCharCode(97+Math.floor(i/26))+String.fromCharCode(97+i%26));
 const g=pair(tokens,tokens);
 const res={sentences:[{id:'pair',graph:g}],stories:[{id:'story',states:[{accept:false,edges:[{grammar:'pair',to:1,maxWords:2}]},{accept:true,edges:[{grammar:'pair',to:1,maxWords:2}]}]}]};
 const genome=makeFixedSeed({source:{...makeSeed(),schema:LARGE_SCHEMA,resources:res},checkBytes:2,placement:'prefix',multiplier:17,spread:true,literalCapacity:true});
 const c=compileGenome(genome),r=createErasureRecovery(genome,32),payload='ab'.repeat(32);
 const words=c.run('encode',[payload]).value.value.replaceAll('.','').toLowerCase().split(' '),erased=words.slice(1);
 assert.deepEqual(r.census(erased,{position:0}),{count:512,exact:true});
 assert.deepEqual(r.recover(erased.join(' '),{position:0}),{status:'budget',examinedCandidates:0,candidateLowerBound:257});
 assert.equal(r.recover(words.join(' ')).status,'invalid');
 assert.throws(()=>createErasureRecovery(genome,31));
});

test('explicit hints intersect exact grammar candidates without changing no-hint behaviour',()=>{
 const vocab=['ben','cat','dog','red','blue'],trace=traceFor(resource);
 for(const n of [4,5,6,7]){
  const index=createErasureIndex(resource,n);
  const canonical=n%2?['cat','red','cat']:['ben','cat'];
  canonical.push(...(n>=6?['blue','dog','red','cat']:['red','cat']));
  for(let i=0;i<n;i++){
   const words=canonical.filter((_,j)=>i!==j);
   for(const position of [null,i])for(const hint of [null,{prefix:'c'},{suffix:'g'},{length:3},{prefix:'b',length:4},{prefix:'r',suffix:'d',length:3},{prefix:'zz'}]){
    const expected=new Set();
    for(const pos of position===null?Array.from({length:n},(_,j)=>j):[position])for(const w of vocab){
     if(hint&&(hint.prefix&&!w.startsWith(hint.prefix)||hint.suffix&&!w.endsWith(hint.suffix)||hint.length&&w.length!==hint.length))continue;
     const ws=[...words.slice(0,pos),w,...words.slice(pos)];
     if(trace(canonicalParity(ws,n)))expected.add(ws.join(' '));
    }
    const actual=new Set([...index.insertions(words,position,hint)].map(ws=>ws.join(' ')));
    assert.deepEqual(actual,expected);
    assert.deepEqual(index.census(words,{position,hint}),{count:expected.size,exact:true});
   }
  }
 }
 for(const hint of [{prefix:'A'},{suffix:'?'},{length:0},{length:1,prefix:'ab'},{unknown:'x'},[],{length:1.5}])assert.throws(()=>compileHint(hint));
 const match=compileHint({prefix:'ca',suffix:'t',length:3});
 assert.equal(match('cat'),true);assert.equal(match('car'),false);assert.equal(match('cart'),false);
});
test('hint can make an otherwise over-budget erasure uniquely enumerable',()=>{
 const tokens=Array.from({length:512},(_,i)=>'w'+String.fromCharCode(97+Math.floor(i/26))+String.fromCharCode(97+i%26));
 const g=pair(tokens,tokens);
 const res={sentences:[{id:'pair',graph:g}],stories:[{id:'story',states:[{accept:false,edges:[{grammar:'pair',to:1,maxWords:2}]},{accept:true,edges:[{grammar:'pair',to:1,maxWords:2}]}]}]};
 const genome=makeFixedSeed({source:{...makeSeed(),schema:LARGE_SCHEMA,resources:res},checkBytes:2,placement:'prefix',multiplier:17,spread:true,literalCapacity:true});
 const c=compileGenome(genome),r=createErasureRecovery(genome,32),payload='ab'.repeat(32);
 const words=c.run('encode',[payload]).value.value.replaceAll('.','').toLowerCase().split(' '),erased=words.slice(1);
 assert.equal(r.recover(erased.join(' '),{position:0}).status,'budget');
 const hint={prefix:words[0],length:words[0].length};
 assert.deepEqual(r.census(erased,{position:0,hint}),{count:1,exact:true});
 assert.deepEqual(r.recover(erased.join(' '),{position:0,hint}),{status:'repaired-payload',payload,examinedCandidates:1,candidateCount:1});
 assert.equal(r.recover(erased.join(' '),{position:0,hint:{prefix:'zzz'}}).status,'no-valid-payload');
});

test('extended erasure is explicit, bounded and equivalent to exhaustive canonical decoding',()=>{
 const tokens=Array.from({length:512},(_,i)=>'w'+String.fromCharCode(97+Math.floor(i/26))+String.fromCharCode(97+i%26));
 const g=pair(tokens,tokens);
 const res={sentences:[{id:'pair',graph:g}],stories:[{id:'story',states:[{accept:false,edges:[{grammar:'pair',to:1,maxWords:2}]},{accept:true,edges:[{grammar:'pair',to:1,maxWords:2}]}]}]};
 const genome=makeFixedSeed({source:{...makeSeed(),schema:LARGE_SCHEMA,resources:res},checkBytes:4,placement:'prefix',multiplier:17,spread:true,literalCapacity:true});
 const c=compileGenome(genome),payload='ab'.repeat(32),standard=createErasureRecovery(genome,32);
 assert.throws(()=>createErasureRecovery(genome,32,{maxCandidates:257}));
 assert.throws(()=>createExtendedErasureRecovery(genome,32,{maxCandidates:EXTENDED_ERASURE_LIMIT+1}));
 const words=c.run('encode',[payload]).value.value.replaceAll('.','').toLowerCase().split(' '),erased=words.slice(1),text=erased.join(' ');
 assert.equal(standard.recover(text,{position:0}).status,'budget');
 const narrow=createExtendedErasureRecovery(genome,32,{maxCandidates:511});
 assert.deepEqual(narrow.recover(text,{position:0}),{status:'budget',examinedCandidates:0,candidateLowerBound:512});
 const valid=new Set(tokens.flatMap(w=>{
  const decoded=c.run('decode',[canonicalParity([w,...erased],words.length)]).value;
  return decoded.tag==='some'?[decoded.value]:[];
 }));
 assert.ok(valid.has(payload));
 const extended=createExtendedErasureRecovery(genome,32,{maxCandidates:512});
 const actual=extended.recover(text,{position:0});
 assert.equal(actual.candidateCount,512);
 if(valid.size===1){
  assert.equal(actual.status,'repaired-payload');assert.equal(actual.payload,payload);assert.equal(actual.examinedCandidates,512);
 }else{
  assert.equal(actual.status,'payload-ambiguous');assert.ok(!Object.hasOwn(actual,'payload'));
 }
 const hint={prefix:words[0],length:words[0].length};
 assert.deepEqual(extended.recover(text,{position:0,hint}),standard.recover(text,{position:0,hint}));
});

test('leftmost-run enumeration equals ordered Set deduplication, with hints and fixed positions',()=>{
 const vocabulary=['ben','cat','dog','red','blue'];
 const trace=traceFor(resource);
 for(const n of [4,5,6,7]){
  const index=createErasureIndex(resource,n);
  // Exhaust the reduced alphabet panel, including repeated adjacent words.
  for(let k=0;k<3**(n-1);k++){
   let x=k;const words=Array.from({length:n-1},()=>{const w=['cat','red','ben'][x%3];x=Math.floor(x/3);return w;});
   for(const hint of [null,{prefix:'c'},{length:3}]){
    const expected=[...new Set([...index.insertions(words,null,hint)].map(ws=>ws.join(' ')))];
    const actual=[...index.distinctInsertions(words,null,hint)].map(ws=>ws.join(' '));
    assert.deepEqual(actual,expected);
    for(const pos of [0,n-1]){
     assert.deepEqual([...index.distinctInsertions(words,pos,hint)],[...index.insertions(words,pos,hint)]);
    }
   }
  }
 }
 // A known position must not be suppressed even if the preceding word
 // equals the inserted word. A simple repeated-token grammar exercises
 // this case directly.
 const g=pair(['cat'],['cat']),res={sentences:[{id:'pair',graph:g}],stories:[{id:'story',states:[{accept:false,edges:[{grammar:'pair',to:1,maxWords:2}]},{accept:true,edges:[{grammar:'pair',to:1,maxWords:2}]}]}]};
 const index=createErasureIndex(res,4),words=['cat','cat','cat'];
 assert.equal([...index.insertions(words)].length,4);
 assert.equal([...index.distinctInsertions(words)].length,1);
 assert.deepEqual([...index.distinctInsertions(words,3)],[['cat','cat','cat','cat']]);
});
