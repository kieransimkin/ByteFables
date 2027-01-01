import test from 'node:test';
import assert from 'node:assert/strict';
import {compileCountedGrammar} from '../experiments/mnemonic/counted-grammar.mjs';
import {SUBJECTS} from '../experiments/mnemonic/glimmerfable-density-first.mjs';
import {counts,traceFor} from '../experiments/mnemonic/glimmerfable-bass-ben-stories.mjs';
import {shortGraph,periodicCounts,densityFrontier,audit,inspect,PERIODS} from '../experiments/mnemonic/glimmerfable-periodic-grounding.mjs';
const groups=SUBJECTS.groups,words=groups.map(g=>g.cue);
const graph={start:'r',nodes:{r:{accept:false,edges:[{words:[...words,'unknown'],to:'v'}]},v:{accept:false,edges:[{words:['danced','sang'],to:'e'}]},e:{accept:true,edges:[{words:['softly'],to:'t'}]},t:{accept:true,edges:[{words:['today'],to:'end'}]},end:{accept:true,edges:[]}}};
const lex={groups:groups.map(g=>({setting:g.setting,strict:[g.cue],broad:[g.cue]}))};
test('short graph exactly preserves two and three word ranks and rejects longer phrases',()=>{
 const original=compileCountedGrammar('source',graph).rows;
 const restricted=compileCountedGrammar('short',shortGraph(graph)).rows;
 assert.deepEqual(restricted.map(r=>r.words),[2,3]);
 for(const [i,r] of restricted.entries()){
  assert.equal(r.capacity,original[i].capacity);
  for(let k=0n;k<r.capacity;k++){
   const ws=r.unrankWords(k);assert.deepEqual(ws,original[i].unrankWords(k));assert.equal(r.rankWords(ws),k);
  }
 }
});
test('periodic coefficient recurrence equals exhaustive weighted compositions',()=>{
 const anchored=[2n,1n],full=[3n,2n];
 for(const p of PERIODS){
  const got=periodicCounts(anchored,full,p,14);
  function brute(w,i){
   if(w===0)return 1n;if(w<0)return 0n;
   const [a,b]=p>1&&i===p-1?full:anchored;
   return a*brute(w-2,(i+1)%p)+b*brute(w-3,(i+1)%p);
  }
  for(let w=0;w<=14;w++)for(let i=0;i<p;i++)assert.equal(got[i][w],brute(w,i));
 }
});
const sentence=ws=>ws[0][0].toUpperCase()+ws[0].slice(1)+' '+ws.slice(1).join(' ')+'.';
test('periodic grammar counts, phase constraints, and equal scene shares',()=>{
 for(const p of PERIODS){
  const built=audit(graph,lex,'strict',p),trace=traceFor(built.resource);
  assert.deepEqual(counts(built.resource,40),built.total.slice(0,41));
  assert.ok(built.byBranch.every(b=>b.every((n,w)=>n===built.byBranch[0][w])));
  const opening=compileCountedGrammar('open',built.resource.sentences[0].graph).rows[0].unrankWords(0n);
  const first=sentence(opening),anchor=sentence([words[0],'danced']),free='Unknown danced.';
  assert.equal(trace(first+' '+free),null);
  for(let k=0;k<=2*p+1;k++){
   const clauses=Array.from({length:k},(_,i)=>p>1&&i%p===p-1?free:anchor);
   const text=[first,...clauses].join(' '),r=inspect(text,built,trace);
   assert.equal(r.required,k-(p===1?0:Math.floor(k/p)));
   assert.equal(r.anchored,r.required);
   for(let i=0;i<k;i++)if(!(p>1&&i%p===p-1)){
    const invalid=[...clauses];invalid[i]=free;
    assert.equal(trace([first,...invalid].join(' ')),null);
   }
  }
 }
});

test('capacity frontier returns exact integer threshold on either axis',()=>{
 const frontier=densityFrontier(1n,[3n,2n],8,6);
 // Five tail words: pair then triple, or triple then pair (2AB).
 assert.equal(frontier.capacity,'12');
 assert.equal(frontier.minimumPairsWithTriplesFixed,'16');
 assert.equal(frontier.minimumTriplesWithPairsFixed,'11');
 const impossible=densityFrontier(1n,[3n,2n],6,6);
 assert.equal(impossible.minimumPairsWithTriplesFixed,null);
 assert.equal(impossible.minimumTriplesWithPairsFixed,'64');
 const measured=densityFrontier(1048576n,[50935274n,513866552n],22,264);
 assert.equal(measured.floorBits,256);
 assert.equal(measured.minimumPairsWithTriplesFixed,'94032537');
 assert.equal(measured.minimumTriplesWithPairsFixed,'59375910480');
});
