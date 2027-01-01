import test from 'node:test';
import assert from 'node:assert/strict';
import {compoundEvents,branchingCounts,TARGET_WORDS} from '../experiments/mnemonic/glimmerfable-branching-fragments.mjs';
import {compileCountedGrammar} from '../experiments/mnemonic/counted-grammar.mjs';
import {wordMachine,proveSegmentation} from '../experiments/mnemonic/stateful-segmentation-proof.mjs';
import {resolveStateful} from '../experiments/mnemonic/stateful-word-layout.mjs';
import {counts,traceFor} from '../experiments/mnemonic/glimmerfable-bass-ben-stories.mjs';
const graph={start:'r',nodes:{r:{accept:false,edges:[{words:['ben','carlos'],to:'v'}]},v:{accept:false,edges:[{words:['found'],to:'o'}]},o:{accept:false,edges:[{words:['bell','drum'],to:'e'}]},e:{accept:true,edges:[]}}};
const pair={start:'r',nodes:{r:{accept:false,edges:[{words:['silver'],to:'o'}]},o:{accept:false,edges:[{words:['bell'],to:'e'}]},e:{accept:true,edges:[]}}};
test('screened connector composes event clauses up to the mnemonic budget',()=>{
 const g=compoundEvents([graph],['then']),rows=compileCountedGrammar('event',g).rows;
 assert.equal(TARGET_WORDS,21);
 assert.deepEqual(rows.map(r=>r.words),[3,7,11,15,19]);
 assert.deepEqual(rows.map(r=>r.capacity),[4n,16n,64n,256n,1024n]);
 const long=Array.from({length:5},()=>['ben','found','bell']).flatMap((x,i)=>i?['then',...x]:x);
 const row=rows.at(-1),rank=row.rankWords(long);
 assert.notEqual(rank,null);assert.deepEqual(row.unrankWords(rank),long);
 assert.deepEqual(compileCountedGrammar('event',compoundEvents([graph],[])).rows.map(r=>r.words),[3]);
 assert.throws(()=>compoundEvents([graph],['ben']));
});
test('unpunctuated recovery distinguishes long fragments from short ones',()=>{
 const event=compoundEvents([graph],['then']);
 const resources={sentences:[{id:'pair',graph:pair},{id:'event',graph:event}],stories:[{id:'story',states:[{accept:false,edges:[{grammar:'pair',to:1,maxWords:2}]},{accept:true,edges:[{grammar:'pair',to:1,maxWords:2},{grammar:'event',to:1,maxWords:21}]}]}]};
 assert.equal(proveSegmentation(wordMachine(resources)).status,'unambiguous');
 const pairRows=compileCountedGrammar('pair',pair).rows,rows=compileCountedGrammar('event',event).rows;
 const m=[{accept:false,edges:pairRows.map(row=>({row,to:1}))},{accept:true,edges:[...pairRows,...rows].map(row=>({row,to:1}))}];
 const text='Silver bell. '+Array(5).fill('ben found bell').join(' then ').replace(/^b/,'B')+'.';
 const ws=text.toLowerCase().replaceAll('.','').split(' ');
 assert.equal(ws.length,21);assert.ok(traceFor(resources)(text));
 const out=resolveStateful(ws,m,t=>({tag:'some',value:t}));
 assert.equal(out.parseCount,1);assert.equal(out.payload,text);
 const {total,patterns}=branchingCounts([1n,0n],[[2,1n],...rows.map(r=>[r.words,r.capacity])],32);
 assert.deepEqual(total,counts(resources,32));assert.ok(patterns[21]>1n);
});
test('a branch sequence contributes its own exact rank space',()=>{
 const q=branchingCounts([1n,0n],[[2,2n],[3,3n]],9);
 assert.equal(q.total[7],12n);assert.equal(q.patterns[7],2n);
 assert.equal(q.total[8],17n);assert.equal(q.patterns[8],2n);
});
