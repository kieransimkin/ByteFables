import test from 'node:test';
import assert from 'node:assert/strict';
import {compileCountedGrammar} from '../experiments/mnemonic/counted-grammar.mjs';
import {SUBJECTS} from '../experiments/mnemonic/glimmerfable-density-first.mjs';
import {PACK} from '../experiments/mnemonic/glimmerfable-vivid-role-objects.mjs';
import {counts,traceFor} from '../experiments/mnemonic/glimmerfable-bass-ben-stories.mjs';
import {audit as orientationAudit} from '../experiments/mnemonic/glimmerfable-character-led-events.mjs';
import {expandOpenings,phaseCounts,audit,inspect,MODES,PERIODS} from '../experiments/mnemonic/glimmerfable-dense-two-word-openings.mjs';
const groups=SUBJECTS.groups,words=groups.map(g=>g.cue);
const graph={start:'r',nodes:{r:{accept:false,edges:[{words:[...words,'unknown'],to:'v'}]},v:{accept:false,edges:[{words:['danced','sang'],to:'e'}]},e:{accept:true,edges:[{words:['softly'],to:'t'}]},t:{accept:true,edges:[]}}};
const lex={groups:groups.map(g=>({setting:g.setting,strict:[g.cue],broad:[g.cue]}))};
const sentence=ws=>ws[0][0].toUpperCase()+ws[0].slice(1)+' '+ws.slice(1).join(' ')+'.';
const roles=i=>PACK.scenes.find(s=>s.id===groups[i].setting).characters.map(c=>PACK.aliases[c]);
test('dense labels retain each original three-word event and enforce exact role membership',()=>{
 const parent=orientationAudit(graph,lex,'strict','bidirectional');
 const expanded=expandOpenings(parent,'mixed'),source=parent.resource.sentences;
 assert.deepEqual(expanded.openingRadices,[192n,24576n]);
 for(const s of source.filter(s=>s.id!=='global')){
  const old=compileCountedGrammar('old',s.graph).rows[0];
  const rows=compileCountedGrammar('new',expanded.sentences.find(x=>x.id===s.id).graph).rows;
  assert.equal(rows[1].capacity,old.capacity);
  for(let k=0n;k<old.capacity;k++){
   const ws=old.unrankWords(k),rank=rows[1].rankWords(ws);
   assert.notEqual(rank,null);assert.deepEqual(rows[1].unrankWords(rank),ws);
  }
  for(let k=0n;k<rows[0].capacity;k++){
   const ws=rows[0].unrankWords(k);assert.equal(rows[0].rankWords(ws),k);
  }
 }
 const reverse=compileCountedGrammar('reverse',expanded.sentences.find(s=>s.id==='character-first').graph).rows[0];
 for(const [i,xs] of parent.subjects.entries()){
  const forward=compileCountedGrammar('forward',expanded.sentences.find(s=>s.id==='opening-'+i).graph).rows[0];
  for(const x of xs)for(const alias of Object.values(PACK.aliases)){
   const allowed=roles(i).includes(alias);
   assert.equal(forward.rankWords([x,alias])!==null,allowed);
   assert.equal(reverse.rankWords([alias,x])!==null,allowed);
  }
 }
});
test('phase counts agree with exhaustive weighted compositions',()=>{
 const a=[2n,1n],b=[3n,4n];
 for(const p of PERIODS){
  const rows=phaseCounts(a,b,p,14);
  function brute(w,i){
   if(w===0)return 1n;if(w<0)return 0n;
   const r=i===0?a:b,j=(i+1)%p;
   return r[0]*brute(w-2,j)+r[1]*brute(w-3,j);
  }
  for(let w=0;w<=14;w++)for(let i=0;i<p;i++)assert.equal(rows[i][w],brute(w,i));
 }
});
test('mixed opening and sparse grounding counts, canonical membership, and phase rejection',()=>{
 for(const mode of MODES)for(const period of PERIODS){
  const built=audit(graph,lex,'strict',mode,period),trace=traceFor(built.resource);
  assert.deepEqual(counts(built.resource,40),built.total.slice(0,41));
  assert.ok(built.byBranch.every(b=>b.every((n,w)=>n===built.byBranch[0][w])));
  const [a,b]=built.openingRadices;assert.equal(built.total[2],8n*a);assert.equal(built.total[3],8n*b);
  for(const [i,g] of groups.entries()){
   const s=built.subjects[i][0],c=roles(i)[0],anchor=sentence([g.cue,'danced']),free='Unknown danced.';
   const old=sentence([s,'welcomed',c]),rev=sentence([c,'welcomed',s]);
   for(const opening of [old,rev]){
    assert.equal(inspect(opening,built,trace).setting,g.setting);
    assert.equal(trace(opening+' '+free),null);
   }
   for(const opening of [sentence([s,c]),sentence([c,s])]){
    assert.equal(Boolean(trace(opening)),mode==='mixed');
    if(mode==='mixed'){
     assert.equal(inspect(opening,built,trace).setting,g.setting);
     assert.equal(inspect(opening,built,trace).openingWords,2);
    }
   }
   const foreign=Object.values(PACK.aliases).find(x=>!roles(i).includes(x));
   assert.equal(trace(sentence([foreign,s])),null);
   for(let k=0;k<=2*period+1;k++){
    const clauses=Array.from({length:k},(_,j)=>j%period===0?anchor:free);
    const text=[old,...clauses].join(' '),r=inspect(text,built,trace);
    assert.equal(r.required,Math.ceil(k/period));assert.equal(r.anchored,r.required);
    for(let j=0;j<k;j+=period){
     const invalid=[...clauses];invalid[j]=free;
     assert.equal(trace([old,...invalid].join(' ')),null);
    }
   }
  }
 }
});
