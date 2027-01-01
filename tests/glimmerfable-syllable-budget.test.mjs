import test from 'node:test';
import assert from 'node:assert/strict';
import {compileCountedGrammar} from '../experiments/mnemonic/counted-grammar.mjs';
import {syllableScores,syllableCount,project,frontier,syllableQuality,CAPS} from '../experiments/mnemonic/glimmerfable-syllable-budget.mjs';
const pair=(roots,words)=>({start:'r',nodes:{r:{accept:false,edges:[{words:roots,to:'s'}]},s:{accept:false,edges:[{words,to:'e'}]},e:{accept:true,edges:[]}}});
const full=pair(['one','two','three','unknown'],['four','five','six']);
const anchored=pair(['one','two'],['four','five','six']);
const early=pair(['one'],['four','five','six']);
const deferred=pair(['two','three','unknown'],['four','five','six']);
const graphs={global:anchored,unrestricted:full,'early-anchor':early,'defer-anchor':deferred};
const syllables=new Map([['one',1],['two',2],['three',3],['four',1],['five',2],['six',3]]);
const scores=new Map([...syllables.keys()].map(w=>[w,300]));
test('projection and independent count equal exhaustive accepted pairs at every cap',()=>{
 const row=compileCountedGrammar('source',full).rows[0];
 const pairs=Array.from({length:Number(row.capacity)},(_,i)=>row.unrankWords(BigInt(i)));
 for(const cap of CAPS){
  const expected=pairs.filter(ws=>ws.every(w=>syllables.has(w))&&ws.reduce((n,w)=>n+syllables.get(w),0)<=cap);
  const g=project(full,syllables,cap);
  assert.equal(syllableCount(full,syllables,cap),BigInt(expected.length));
  const r=compileCountedGrammar('projected',g).rows[0];
  assert.equal(r.capacity,BigInt(expected.length));
  assert.deepEqual(Array.from({length:Number(r.capacity)},(_,i)=>r.unrankWords(BigInt(i)).join(' ')).sort(),expected.map(ws=>ws.join(' ')).sort());
 }
 assert.equal(project(full,new Map(),6),null);
});
test('frontier picks tightest feasible cap and next infeasible frequency step',()=>{
 const result=frontier(graphs,scores,syllables,[1n<<260n,1n<<268n],[6,7],8,'one-per-two');
 assert.equal(result.best.cap,3);
 assert.equal(result.rows[0].feasible,false);
 assert.equal(result.best.selected.floor,300);
 assert.equal(result.best.next.floor,301);
 assert.equal(result.best.next.feasible,false);
});
test('missing or out-of-range pronunciation evidence is excluded; opening not counted',()=>{
 const evidence={schema:'BFL-lexical-evidence/0',words:{one:{syllables:1},two:{syllables:2},unknown:{syllables:null},bad:{syllables:4}}};
 assert.deepEqual([...syllableScores(evidence)],[['one',1],['two',2]]);
 assert.deepEqual(syllableQuality('Ben danced. One six. Two six.',syllables),{pairs:2,sum:9,maximum:5,overFour:1});
 assert.throws(()=>syllableQuality('Ben danced. Unknown six.',syllables));
});
