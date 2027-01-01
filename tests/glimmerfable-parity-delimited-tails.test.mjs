import test from 'node:test';
import assert from 'node:assert/strict';
import {compileCountedGrammar} from '../experiments/mnemonic/counted-grammar.mjs';
import {SUBJECTS} from '../experiments/mnemonic/glimmerfable-density-first.mjs';
import {PACK} from '../experiments/mnemonic/glimmerfable-vivid-role-objects.mjs';
import {ACTIONS} from '../experiments/mnemonic/glimmerfable-finite-action-openings.mjs';
import {counts,traceFor} from '../experiments/mnemonic/glimmerfable-bass-ben-stories.mjs';
import {wordMachine,proveSegmentation} from '../experiments/mnemonic/stateful-segmentation-proof.mjs';
import {pairGraph,parityCounts,audit,inspect,PERIODS} from '../experiments/mnemonic/glimmerfable-parity-delimited-tails.mjs';
const groups=SUBJECTS.groups,words=groups.map(g=>g.cue);
const graph={start:'r',nodes:{r:{accept:false,edges:[{words:[...words,'unknown'],to:'v'}]},v:{accept:false,edges:[{words:['danced','sang'],to:'e'}]},e:{accept:true,edges:[{words:['softly'],to:'t'}]},t:{accept:true,edges:[]}}};
const lex={groups:groups.map(g=>({setting:g.setting,strict:[g.cue],broad:[g.cue]}))};
const sentence=ws=>ws[0][0].toUpperCase()+ws[0].slice(1)+' '+ws.slice(1).join(' ')+'.';
test('pair projection preserves every two-word rank and rejects all triples',()=>{
 const original=compileCountedGrammar('old',graph).rows[0],rows=compileCountedGrammar('new',pairGraph(graph)).rows;
 assert.equal(rows.length,1);assert.equal(rows[0].capacity,original.capacity);
 for(let k=0n;k<original.capacity;k++){
  const ws=original.unrankWords(k);assert.deepEqual(rows[0].unrankWords(k),ws);assert.equal(rows[0].rankWords(ws),k);
 }
});
test('parity count equals independent weighted composition oracle',()=>{
 const opening=[3n,5n];
 for(const p of PERIODS){
  function tail(w,i){if(w===0)return 1n;if(w<0)return 0n;return (i%p===0?2n:7n)*tail(w-2,i+1);}
  const actual=parityCounts(opening,2n,7n,p,30);
  for(let w=0;w<=30;w++)assert.equal(actual[w],3n*tail(w-2,0)+5n*tail(w-3,0));
 }
});
test('all fixed-tail resources have exact counts, retain both opening lengths, and prove uniqueness',()=>{
 for(const p of PERIODS){
  const built=audit(graph,lex,'strict',p),trace=traceFor(built.resource);
  assert.deepEqual(counts(built.resource,40),built.total.slice(0,41));
  assert.equal(proveSegmentation(wordMachine(built.resource)).status,'unambiguous');
  for(const [i,g] of groups.entries()){
   const alias=PACK.aliases[PACK.scenes.find(s=>s.id===g.setting).characters[0]];
   const anchor=sentence([g.cue,'danced']),free='Unknown danced.';
   const firsts=[sentence([alias,ACTIONS.groups[i].forms[0][0]]),sentence([built.subjects[i][0],'welcomed',alias])];
   for(const [j,first] of firsts.entries()){
    assert.equal(inspect(first,built,trace).openingWords,j+2);
    assert.equal(trace(first+' '+free),null);
    assert.equal(trace(first+' '+sentence([g.cue,'danced','softly'])),null);
    const tails=Array.from({length:2*p+1},(_,k)=>k%p===0?anchor:free);
    const r=inspect([first,...tails].join(' '),built,trace);
    assert.equal(r.required,3);assert.equal(r.openingWords,j+2);assert.equal(r.anchored,3);
   }
  }
 }
});
