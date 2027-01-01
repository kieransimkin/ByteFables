import test from 'node:test';
import assert from 'node:assert/strict';
import {compileCountedGrammar} from '../experiments/mnemonic/counted-grammar.mjs';
import {SUBJECTS} from '../experiments/mnemonic/glimmerfable-density-first.mjs';
import {PACK} from '../experiments/mnemonic/glimmerfable-vivid-role-objects.mjs';
import {ACTIONS} from '../experiments/mnemonic/glimmerfable-finite-action-openings.mjs';
import {counts,traceFor} from '../experiments/mnemonic/glimmerfable-bass-ben-stories.mjs';
import {wordMachine,proveSegmentation} from '../experiments/mnemonic/stateful-segmentation-proof.mjs';
import {rootMass,selectRoots,rootGraph,blockCounts,audit,inspect,MODES} from '../experiments/mnemonic/glimmerfable-delimited-triple-blocks.mjs';
const groups=SUBJECTS.groups,words=groups.map(g=>g.cue);
const graph={start:'r',nodes:{r:{accept:false,edges:[{words:[...words,'unknown'],to:'v'},{words:['strange'],to:'a'}]},v:{accept:false,edges:[{words:['danced','sang'],to:'e'}]},e:{accept:true,edges:[{words:['softly'],to:'t'}]},a:{accept:false,edges:[{words:['little'],to:'b'}]},b:{accept:false,edges:[{words:['birds'],to:'t'}]},t:{accept:true,edges:[]}}};
const lex={groups:groups.map(g=>({setting:g.setting,strict:[g.cue],broad:[g.cue]}))};
const sentence=ws=>ws[0][0].toUpperCase()+ws[0].slice(1)+' '+ws.slice(1).join(' ')+'.';
test('root selection includes zero-pair-cost triple roots and counts exact projections',()=>{
 const masses=rootMass(graph);
 assert.deepEqual(masses.find(x=>x.word==='strange'),{word:'strange',pairs:0n,triples:1n});
 for(const mode of MODES){
  const s=selectRoots(graph,mode);
  assert.ok(s.roots.has('strange'));assert.equal(s.lost,0n);
  assert.ok(s.lost<=s.budget);
  const rows=compileCountedGrammar('triple',rootGraph(graph,3,w=>s.roots.has(w))).rows;
  assert.deepEqual(rows.map(r=>[r.words,r.capacity]),[[3,s.gained]]);
  const reduced=compileCountedGrammar('pair',rootGraph(graph,2,w=>!s.roots.has(w))).rows[0];
  assert.equal(reduced.capacity,s.full-s.lost);
 }
});
test('block counts match exhaustive small weighted composition oracle',()=>{
 const got=blockCounts([2n,3n],2n,5n,4n,3n,7n,30);
 function tail(w,phase){
  if(w===0)return 1n;if(w<0)return 0n;
  if(phase===0)return 2n*tail(w-2,1);
  if(phase===1)return 4n*tail(w-2,2)+21n*tail(w-6,0);
  return 5n*tail(w-2,(phase+1)%4);
 }
 for(let w=0;w<=30;w++)assert.equal(got[w],2n*tail(w-2,0)+3n*tail(w-3,0));
});
test('both block structures accepted, incomplete or misplaced triples rejected, all-length proof',()=>{
 for(const mode of MODES){
  const built=audit(graph,lex,'strict',mode),trace=traceFor(built.resource);
  assert.deepEqual(counts(built.resource,40),built.total.slice(0,41));
  assert.equal(proveSegmentation(wordMachine(built.resource)).status,'unambiguous');
  const alias=PACK.aliases[PACK.scenes.find(s=>s.id===groups[0].setting).characters[0]];
  const first=sentence([alias,ACTIONS.groups[0].forms[0][0]]),anchor=sentence([words[0],'danced']);
  const triple='Strange little birds.',pair='Unknown danced.';
  const a=[first,anchor,triple,triple,anchor].join(' ');
  const b=[first,anchor,pair,pair,pair,anchor].join(' ');
  assert.equal(inspect(a,built,trace).tripleBlocks,1);
  assert.equal(inspect(b,built,trace).tripleBlocks,0);
  assert.equal(inspect(a,built,trace).virtualSlots,5);
  assert.equal(inspect(a,built,trace).required,2);
  assert.equal(a.split(' ').length,b.split(' ').length);
  assert.equal(trace([first,anchor,triple].join(' ')),null);
  assert.equal(trace([first,triple,triple].join(' ')),null);
  assert.equal(trace([first,anchor,pair,triple,triple].join(' ')),null);
 }
});
