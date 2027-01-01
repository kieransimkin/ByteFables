import test from 'node:test';
import assert from 'node:assert/strict';
import {tripleGraph,tripleCycleCounts,buildTripleCycle,inspectTripleCycle} from '../experiments/mnemonic/glimmerfable-screened-triple-cycle.mjs';
import {compileCountedGrammar} from '../experiments/mnemonic/counted-grammar.mjs';
import {counts,traceFor} from '../experiments/mnemonic/glimmerfable-bass-ben-stories.mjs';
import {wordMachine,proveSegmentation} from '../experiments/mnemonic/stateful-segmentation-proof.mjs';
const opening={start:'r',nodes:{r:{accept:false,edges:[{words:['ben'],to:'v'}]},v:{accept:false,edges:[{words:['danced'],to:'e'},{words:['found'],to:'o'}]},o:{accept:false,edges:[{words:['bell','drum','radio'],to:'e'}]},e:{accept:true,edges:[]}}};
const anchors=new Set(['bell','drum']),scores=new Map(['ben','found','bell','drum','radio','danced'].map(w=>[w,400])),syllables=new Map([...scores.keys()].map(w=>[w,w==='radio'?3:1]));
test('triple graph excludes short paths, missing anchors and excessive syllables',()=>{
 const g=tripleGraph(opening,anchors,scores,syllables,4,250),rows=compileCountedGrammar('triple',g).rows;
 assert.equal(rows.length,1);assert.equal(rows[0].words,3);assert.equal(rows[0].capacity,2n);
 assert.notEqual(rows[0].rankWords(['ben','found','bell']),null);
 assert.equal(rows[0].rankWords(['ben','found','radio']),null);
 assert.equal(tripleGraph(opening,new Set(),scores,syllables,6,250),null);
 assert.equal(tripleGraph(opening,anchors,scores,syllables,2,250),null);
});
test('mixed cycle preserves parity and agrees with independent exact count',()=>{
 const pair={start:'r',nodes:{r:{accept:false,edges:[{words:['silver'],to:'m'}]},m:{accept:false,edges:[{words:['bell'],to:'e'}]},e:{accept:true,edges:[]}}};
 const root={accept:false,edges:[{grammar:'opening',to:1,maxWords:3}]};
 const resource={sentences:[{id:'opening',graph:opening},{id:'global',graph:pair}],stories:[{id:'story',states:[root]}]};
 const q=buildTripleCycle({resource,membership:{global:['global']},mass:['1','1','1','0']},{rows:new Map([['ring','["bell"]']]),mass:1n},anchors,scores,syllables,5,250);
 assert.equal(q.reason,null);assert.equal(q.tripleMass,'2');
 assert.deepEqual(q.total,counts(q.resource,512));assert.equal(q.total[6],0n);assert.equal(q.total[8],0n);assert.equal(q.total[10],4n);assert.equal(q.total[12],4n);
 const trace=traceFor(q.resource),text='Ben danced. Silver bell. Ben found bell. Ben found drum. Ring bell.';
 assert.equal(proveSegmentation(wordMachine(q.resource)).status,'unambiguous');
 assert.ok(trace(text));assert.equal(inspectTripleCycle(trace(text),[['silver','bell'],['ben','found','bell'],['ben','found','drum'],['ring','bell']],anchors).virtualPairs,5);
 assert.equal(trace('Ben danced. Silver bell. Ben found bell.'),null);
 assert.ok(trace('Ben danced. Silver bell. Ben found bell. Ben found drum.'));
 assert.equal(buildTripleCycle({resource,membership:{global:['global']},mass:['1','1','1','0']},{rows:new Map(),mass:0n},anchors,scores,syllables,5,250).reason,'no-exclusive-commands');
});
test('cycle recurrence reserves six words for two triples',()=>{
 const c=tripleCycleCounts([1n,2n],2n,3n,5n,22);
 assert.deepEqual(c.filter((_,i)=>i%2===0),[0n,1n,2n,0n,0n,18n,90n,180n,0n,0n,1620n,8100n]);
});
