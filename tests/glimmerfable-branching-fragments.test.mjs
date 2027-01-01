import test from 'node:test';
import assert from 'node:assert/strict';
import {compoundEvents,mixedCompoundEvents,componentRadices,compoundComponentCounts,projectEvent,splitEventComponents,inspectBranching,branchingCounts,TARGET_WORDS} from '../experiments/mnemonic/glimmerfable-branching-fragments.mjs';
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

const twoAndThree={start:'r',nodes:{r:{accept:false,edges:[{words:['ben'],to:'v'}]},v:{accept:false,edges:[{words:['danced'],to:'e'},{words:['found'],to:'o'}]},o:{accept:false,edges:[{words:['bell','drum'],to:'e'}]},e:{accept:true,edges:[]}}};
test('mixed component sequences admit all exact widths within the 21-word clause budget',()=>{
 const g=mixedCompoundEvents([twoAndThree],['then']),rows=compileCountedGrammar('event',g).rows;
 assert.deepEqual(rows.map(r=>r.words),[2,3,5,6,7,8,9,10,11,12,13,14,15,16,17,18,19,20,21]);
 const radices=componentRadices([twoAndThree]);assert.deepEqual(radices,[[2,1n],[3,2n]]);
 const expected=compoundComponentCounts(radices,1);
 for(const row of rows)assert.equal(row.capacity,expected[row.words]);
 // Exhaustively compare the six-word order alternatives, not just the mass.
 const six=rows.find(r=>r.words===6);
 const actual=Array.from({length:Number(six.capacity)},(_,i)=>six.unrankWords(BigInt(i)).join(' ')).sort();
 assert.deepEqual(actual,['ben danced then ben found bell','ben danced then ben found drum','ben found bell then ben danced','ben found drum then ben danced']);
 assert.deepEqual(splitEventComponents(actual[0].split(' '),['then']).map(x=>x.length),[2,3]);
});
test('mixed compound recovery is unambiguous without punctuation and rejects marker collisions',()=>{
 const event=mixedCompoundEvents([twoAndThree],['then']);
 const resources={sentences:[{id:'pair',graph:pair},{id:'branching-events',graph:event}],stories:[{id:'story',states:[{accept:false,edges:[{grammar:'pair',to:1,maxWords:2}]},{accept:true,edges:[{grammar:'pair',to:1,maxWords:2},{grammar:'branching-events',to:1,maxWords:21}]}]}]};
 assert.equal(proveSegmentation(wordMachine(resources)).status,'unambiguous');
 const text='Silver bell. Ben danced then ben found drum. Ben found bell then ben danced.';
 const ws=text.toLowerCase().replaceAll('.','').split(' ');
 const pairRows=compileCountedGrammar('pair',pair).rows,rows=compileCountedGrammar('branching-events',event).rows;
 const m=[{accept:false,edges:pairRows.map(row=>({row,to:1}))},{accept:true,edges:[...pairRows,...rows].map(row=>({row,to:1}))}];
 assert.equal(resolveStateful(ws,m,t=>({tag:'some',value:t})).payload,text);
 const clauses=text.toLowerCase().slice(0,-1).split('. ').map(s=>s.split(' '));
 assert.equal(inspectBranching(traceFor(resources)(text),clauses,new Set(['bell','ben']),['then'],{mixed:true}),'2-6-6');
 assert.throws(()=>mixedCompoundEvents([twoAndThree],['ben']));
 assert.throws(()=>mixedCompoundEvents([twoAndThree],['found']));
 assert.throws(()=>mixedCompoundEvents([twoAndThree],['bell']));
 assert.throws(()=>splitEventComponents(['then','ben','danced'],['then']));
});
test('finite action projection admits two-word events only under their own syllable cap',()=>{
 const scores=new Map([['ben',400],['danced',400],['found',400],['bell',400],['drum',400]]);
 const syllables=new Map([['ben',1],['danced',3],['found',1],['bell',1],['drum',1]]);
 const anchors=new Set(['ben']);
 const projected=projectEvent(twoAndThree,anchors,scores,syllables,6,250,[2,3],3);
 assert.deepEqual(componentRadices([projected]),[[3,2n]]);
 const both=projectEvent(twoAndThree,anchors,scores,syllables,6,250,[2,3],4);
 assert.deepEqual(componentRadices([both]),[[2,1n],[3,2n]]);
 assert.equal(projectEvent(twoAndThree,new Set(),scores,syllables,6,250,[2,3],4),null);
});
