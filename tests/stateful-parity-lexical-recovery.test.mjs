import test from 'node:test';
import assert from 'node:assert/strict';
import {canonicalParity,createParityRecovery} from '../experiments/mnemonic/stateful-parity-lexical-recovery.mjs';
import {mutations,classify,KINDS} from '../experiments/mnemonic/glimmerfable-width-bound-lexical-recovery.mjs';
import {createLexicalRecovery} from '../experiments/mnemonic/compact23-lexical-recovery.mjs';
import {compileGenome,LARGE_SCHEMA} from '../experiments/mnemonic/functional-genome.mjs';
import {makeSeed} from '../experiments/mnemonic/functional-seeds.mjs';
import {makeFixedSeed} from '../experiments/mnemonic/functional-founders.mjs';
test('parity determines canonical opening and fixed pair boundaries',()=>{
 assert.equal(canonicalParity(['one','two','three','four'],4),'One two. Three four.');
 assert.equal(canonicalParity(['one','two','three','four','five'],5),'One two three. Four five.');
 for(const [ws,n] of [[['one'],1],[['one','two'],3],[['one','Two'],2],[['one','two!'],2]])assert.equal(canonicalParity(ws,n),null);
});
test('optional feasibility pruning occurs before bounded candidate accounting',()=>{
 const vocabulary=['cat','bat','rat','dog'];
 const inspect=s=>s==='cat dog'?{status:'unique-payload',payload:'aa',parseCount:1}:{status:'invalid',parseCount:0};
 const base={vocabulary,inspect,wordCount:2,payloadBytes:1,maxCandidates:1};
 assert.equal(createLexicalRecovery(base).recover('hat dog').status,'budget');
 const r=createLexicalRecovery({...base,candidateAccepts:ws=>ws.join(' ')==='cat dog'});
 assert.equal(r.recover('hat dog').payload,'aa');
 assert.equal(r.recover('cat dog').status,'normalized-payload');
 assert.throws(()=>createLexicalRecovery({...base,candidateAccepts:true}));
 assert.doesNotThrow(()=>createLexicalRecovery({...base,wordCount:26}));
 assert.throws(()=>createLexicalRecovery({...base,wordCount:65}));
});
test('certified parity adapter binds payload size and repairs a merged word',()=>{
 const tokens=Array.from({length:512},(_,i)=>'w'+String.fromCharCode(97+Math.floor(i/26))+String.fromCharCode(97+i%26));
 const graph={start:'a',nodes:{a:{accept:false,edges:[{words:tokens,to:'b'}]},b:{accept:false,edges:[{words:tokens,to:'c'}]},c:{accept:true,edges:[]}}};
 const resource={sentences:[{id:'pair',graph}],stories:[{id:'story',states:[{accept:false,edges:[{grammar:'pair',to:1,maxWords:2}]},{accept:true,edges:[{grammar:'pair',to:1,maxWords:2}]}]}]};
 const genome=makeFixedSeed({source:{...makeSeed(),schema:LARGE_SCHEMA,resources:resource},checkBytes:2,placement:'prefix',multiplier:17,spread:true,literalCapacity:true});
 const c=compileGenome(genome),adapter=createParityRecovery(genome),p32='ab'.repeat(32),p33='cd'.repeat(33);
 const e32=c.run('encode',[p32]).value.value,e33=c.run('encode',[p33]).value.value;
 const r=adapter.forSize(32),other=adapter.forSize(33);
 assert.equal(r.recover(e32).payload,p32);assert.equal(other.recover(e33).payload,p33);
 assert.ok(!('payload' in r.recover(e33,{allowRepair:false})));
 assert.ok(!('payload' in other.recover(e32,{allowRepair:false})));
 const ws=e32.replaceAll('.','').toLowerCase().split(' ');
 const merged=[ws[0]+ws[1],...ws.slice(2)].join(' ');
 assert.ok(!('payload' in r.recover(merged,{allowRepair:false})));
 assert.equal(r.recover(merged).payload,p32);
 assert.equal(r.accepts(ws),true);assert.equal(r.accepts(ws.slice(1)),false);
 assert.throws(()=>adapter.forSize(31));
 const recurring=structuredClone(resource);recurring.stories[0].states[1].edges[0].to=0;
 const bad=makeFixedSeed({source:{...makeSeed(),schema:LARGE_SCHEMA,resources:recurring},checkBytes:2,placement:'prefix',multiplier:17,spread:true,literalCapacity:true});
 assert.throws(()=>createParityRecovery(bad),/Opening may recur/);
});
test('deterministic mutation panel and failure classification',()=>{
 const text='Ben danced. Red cats. Blue dogs. Small birds.';
 const m=mutations(text,0);
 assert.deepEqual(Object.keys(m),KINDS);
 assert.deepEqual(m,mutations(text,0));
 assert.equal(m['word-join'],'bendanced red cats blue dogs small birds');
 assert.equal(m['adjacent-clause-swap'],'ben danced blue dogs red cats small birds');
 assert.equal(classify({status:'normalized-payload',payload:'bb'},'aa'),'wrong-direct');
 assert.equal(classify({status:'repaired-payload',payload:'aa'},'aa'),'correct-repair');
 assert.equal(classify({status:'payload-ambiguous'},'aa'),'payload-ambiguous');
 assert.throws(()=>classify({status:'budget',payload:'aa'},'aa'));
});

test('explicit surplus correction checks the union of joins and deletions before acceptance',()=>{
 const vocabulary=['cat','dog','do','g'];
 const inspect=text=>text==='cat dog'?{status:'unique-payload',payload:'aa',parseCount:1}:text==='cat do'?{status:'unique-payload',payload:'bb',parseCount:1}:{status:'invalid',parseCount:0};
 const options={vocabulary,inspect,wordCount:2,payloadBytes:1};
 const standard=createLexicalRecovery(options),surplus=createLexicalRecovery({...options,allowExtraWordDeletion:true});
 assert.equal(standard.recover('cat do g').payload,'aa');
 assert.equal(surplus.recover('cat do g').status,'payload-ambiguous');
 assert.equal(standard.recover('cat unknown dog').status,'no-valid-payload');
 assert.equal(surplus.recover('cat unknown dog').payload,'aa');
 assert.equal(surplus.recover('cat cat dog').payload,'aa');
 assert.equal(surplus.recover('cat dog').status,'normalized-payload');
 assert.equal(surplus.recover('cat unknown dog',{allowRepair:false}).status,'no-valid-payload');
 assert.equal(createLexicalRecovery({...options,allowExtraWordDeletion:true,maxCandidates:1}).recover('cat do g').status,'budget');
 assert.throws(()=>createLexicalRecovery({...options,allowExtraWordDeletion:'yes'}));
});
test('width-bound surplus opt-in retains both primary widths and repairs an unrelated extra word',()=>{
 const tokens=Array.from({length:512},(_,i)=>'w'+String.fromCharCode(97+Math.floor(i/26))+String.fromCharCode(97+i%26));
 const graph={start:'a',nodes:{a:{accept:false,edges:[{words:tokens,to:'b'}]},b:{accept:false,edges:[{words:tokens,to:'c'}]},c:{accept:true,edges:[]}}};
 const resource={sentences:[{id:'pair',graph}],stories:[{id:'story',states:[{accept:false,edges:[{grammar:'pair',to:1,maxWords:2}]},{accept:true,edges:[{grammar:'pair',to:1,maxWords:2}]}]}]};
 const genome=makeFixedSeed({source:{...makeSeed(),schema:LARGE_SCHEMA,resources:resource},checkBytes:4,placement:'prefix',multiplier:17,spread:true,literalCapacity:true});
 const c=compileGenome(genome),adapter=createParityRecovery(genome);
 for(const size of [32,33]){
  const payload='ab'.repeat(size),words=c.run('encode',[payload]).value.value.replaceAll('.','').toLowerCase().split(' ');
  const damaged=[...words.slice(0,2),'unknown',...words.slice(2)].join(' ');
  const standard=adapter.forSize(size),surplus=adapter.forSize(size,{surplusRepair:true});
  assert.equal(standard.recover(damaged).status,'no-valid-payload');
  assert.equal(surplus.recover(damaged).payload,payload);
  assert.equal(surplus.recover(words.join(' ')).payload,payload);
  assert.equal(surplus.recover(damaged,{allowRepair:false}).status,'no-valid-payload');
 }
 assert.throws(()=>adapter.forSize(32,{surplusRepair:1}));
});
