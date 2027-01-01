import test from 'node:test';
import assert from 'node:assert/strict';
import {compileCountedGrammar} from '../experiments/mnemonic/counted-grammar.mjs';
import {SUBJECTS} from '../experiments/mnemonic/glimmerfable-density-first.mjs';
import {PACK} from '../experiments/mnemonic/glimmerfable-vivid-role-objects.mjs';
import {counts,traceFor} from '../experiments/mnemonic/glimmerfable-bass-ben-stories.mjs';
import {audit as orientationAudit} from '../experiments/mnemonic/glimmerfable-character-led-events.mjs';
import {ACTIONS,actionIndex,expandOpenings,phaseCounts,audit,inspect,MODES,PERIODS} from '../experiments/mnemonic/glimmerfable-finite-action-openings.mjs';
const groups=SUBJECTS.groups,words=groups.map(g=>g.cue);
const graph={start:'r',nodes:{r:{accept:false,edges:[{words:[...words,'unknown'],to:'v'}]},v:{accept:false,edges:[{words:['danced','sang'],to:'e'}]},e:{accept:true,edges:[{words:['softly'],to:'t'}]},t:{accept:true,edges:[]}}};
const lex={groups:groups.map(g=>({setting:g.setting,strict:[g.cue],broad:[g.cue]}))};
const sentence=ws=>ws[0][0].toUpperCase()+ws[0].slice(1)+' '+ws.slice(1).join(' ')+'.';
const roles=i=>PACK.scenes.find(s=>s.id===groups[i].setting).characters.map(c=>PACK.aliases[c]);
test('authored finite forms are globally disjoint and tense subsets are exact',()=>{
 const past=actionIndex(ACTIONS,'past'),both=actionIndex(ACTIONS,'both');
 assert.equal(past.byWord.size,288);assert.equal(both.byWord.size,576);
 for(const [w,v] of past.byWord){assert.equal(v.tense,'past');assert.deepEqual(both.byWord.get(w),v);}
 const bad=structuredClone(ACTIONS);bad.groups[1].forms[0][0]=bad.groups[0].forms[0][0];
 assert.throws(()=>actionIndex(bad,'both'));
});
test('new action pairs preserve every original event and reject foreign membership',()=>{
 const parent=orientationAudit(graph,lex,'strict','bidirectional');
 const original=parent.resource.sentences.find(s=>s.id==='character-first');
 const old=compileCountedGrammar('old',original.graph).rows[0];
 for(const mode of MODES){
  const expanded=expandOpenings(parent,mode),selected=actionIndex(ACTIONS,mode);
  assert.deepEqual(expanded.openingRadices,[mode==='past'?144n:288n,parent.openingRadices[1]]);
  const rows=compileCountedGrammar('new',expanded.sentences.find(s=>s.id==='character-first').graph).rows;
  assert.equal(rows[1].capacity,old.capacity);
  for(let k=0n;k<old.capacity;k++){
   const ws=old.unrankWords(k),rank=rows[1].rankWords(ws);
   assert.notEqual(rank,null);assert.deepEqual(rows[1].unrankWords(rank),ws);
  }
  for(const [i,g] of ACTIONS.groups.entries())for(const w of g.forms.flat())for(const alias of Object.values(PACK.aliases)){
   const allowed=roles(i).includes(alias)&&selected.byWord.has(w);
   const rank=rows[0].rankWords([alias,w]);assert.equal(rank!==null,allowed);
   if(allowed)assert.deepEqual(rows[0].unrankWords(rank),[alias,w]);
  }
 }
});
test('exact phase counts and equal scene capacities; inspect action and event witnesses',()=>{
 const a=[2n,1n],b=[3n,4n];
 for(const p of PERIODS){
  const rows=phaseCounts(a,b,p,14);
  function brute(w,i){if(w===0)return 1n;if(w<0)return 0n;const r=i===0?a:b,j=(i+1)%p;return r[0]*brute(w-2,j)+r[1]*brute(w-3,j);}
  for(let w=0;w<=14;w++)for(let i=0;i<p;i++)assert.equal(rows[i][w],brute(w,i));
 }
 for(const mode of MODES)for(const p of PERIODS){
  const built=audit(graph,lex,'strict',mode,p),trace=traceFor(built.resource);
  assert.deepEqual(counts(built.resource,40),built.total.slice(0,41));
  assert.ok(built.byBranch.every(r=>r.every((n,w)=>n===built.byBranch[0][w])));
  assert.equal(built.total[2],8n*built.openingRadices[0]);
  for(const [i,g] of groups.entries()){
   const c=roles(i)[0],action=ACTIONS.groups[i].forms[0],anchor=sentence([g.cue,'danced']),free='Unknown danced.';
   const first=sentence([c,action[0]]);
   assert.equal(inspect(first,built,trace).setting,g.setting);assert.equal(inspect(first,built,trace).tense,'past');
   assert.equal(Boolean(trace(sentence([c,action[1]]))),mode==='both');
   const foreign=Object.values(PACK.aliases).find(x=>!roles(i).includes(x));
   assert.equal(trace(sentence([foreign,action[0]])),null);
   const event=sentence([built.subjects[i][0],'welcomed',c]);
   assert.equal(inspect(event,built,trace).setting,g.setting);
   assert.equal(trace(first+' '+free),null);
   const clauses=Array.from({length:2*p+1},(_,j)=>j%p===0?anchor:free),text=[first,...clauses].join(' '),r=inspect(text,built,trace);
   assert.equal(r.required,3);assert.equal(r.anchored,3);assert.equal(r.openingWords,2);
  }
 }
});
