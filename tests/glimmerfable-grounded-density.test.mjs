import test from 'node:test';
import assert from 'node:assert/strict';
import {compileCountedGrammar} from '../experiments/mnemonic/counted-grammar.mjs';
import {openingGraph,OPEN_COUNT,anchoredCounts,anchoredGraph,recurrence,evolve,dominates,frontier,tokenSet} from '../experiments/mnemonic/glimmerfable-grounded-density.mjs';
import {PACK} from '../experiments/mnemonic/glimmerfable-vivid-role-objects.mjs';
import {SUBJECTS} from '../experiments/mnemonic/glimmerfable-density-first.mjs';
const graph={start:'root',nodes:{root:{accept:false,edges:[{words:['golden','purple'],to:'middle'},{words:['foxes'],to:'other'}]},middle:{accept:false,edges:[{words:['foxes','stars'],to:'finish'}]},other:{accept:false,edges:[{words:['danced'],to:'finish'}]},finish:{accept:true,edges:[{words:['softly','stars'],to:'end'}]},end:{accept:true,edges:[]}}};
test('all 128 opening choices encode a setting and an allowed cast member',()=>{
 const row=compileCountedGrammar('opening',openingGraph()).rows[0];assert.equal(row.words,3);assert.equal(row.capacity,OPEN_COUNT);
 const settings=new Set(),cast=new Set();
 for(let i=0n;i<row.capacity;i++){
  const ws=row.unrankWords(i);assert.equal(row.rankWords(ws),i);
  const scene=SUBJECTS.groups.find(g=>g.cue===ws[0]).setting;
  assert.ok(PACK.scenes.find(s=>s.id===scene).characters.some(c=>PACK.aliases[c]===ws[2]));
  settings.add(scene);cast.add(ws[2]);
 }
 assert.equal(settings.size,8);assert.equal(cast.size,10);
});
test('anchor filter equals exhaustive explicit language intersection at both widths',()=>{
 const source=compileCountedGrammar('source',graph).rows;
 for(const tokens of [new Set(['foxes']),new Set(['stars']),new Set(['golden','softly']),new Set(['foxes','stars'])]){
  const counts=anchoredCounts(graph,tokens);
  for(const mode of ['pairs','triples','both']){
   const target=compileCountedGrammar('grounded',anchoredGraph(graph,tokens,mode)).rows;
   for(const row of source){
    const expected=[];
    for(let i=0n;i<row.capacity;i++){const w=row.unrankWords(i);if(w.some(x=>tokens.has(x)))expected.push(w.join(' '));}
    assert.equal(counts[row.words-2],BigInt(expected.length));
    const actual=target.find(x=>x.words===row.words);
    const include=mode==='both'||(mode==='pairs'?row.words===2:row.words===3);
    if(!include){assert.equal(actual,undefined);continue;}
    const got=[];for(let i=0n;i<actual.capacity;i++){const w=actual.unrankWords(i);assert.equal(actual.rankWords(w),i);got.push(w.join(' '));}
    assert.deepEqual(got.sort(),expected.sort());
   }
  }
 }
 assert.throws(()=>anchoredGraph(graph,new Set(['missing'])));
});
test('exact opening convolution and disjoint width policies',()=>{
 assert.deepEqual(recurrence(2n,3n,9),[0n,0n,0n,128n,0n,256n,384n,512n,1536n,2176n]);
 assert.equal(recurrence(0n,3n,6)[5],0n);assert.equal(recurrence(0n,3n,6)[6],384n);
});
test('bounded seeded genetic search is reproducible and retains all nondominated results',()=>{
 const score=(mask,mode)=>{const n=mask.toString(2).replaceAll('0','').length;return {schedule:[40-n+(mode==='both'?0:1),41-n+(mode==='both'?0:1)],tokens:n+1};};
 const a=evolve(score),b=evolve(score);assert.deepEqual(a,b);assert.ok(a.all.length<=12*9);
 assert.ok(a.all.some(x=>x.mask===0&&x.mode==='both')&&a.all.some(x=>x.mask===255&&x.mode==='both'));
 assert.deepEqual(a.front,frontier(a.all));assert.ok(a.front.every(x=>!a.all.some(y=>dominates(y,x))));
 const lex={groups:Array.from({length:8},(_,i)=>({strict:['strict'+i],broad:['strict'+i,'broad'+i]}))};
 assert.equal(tokenSet(lex,0).size,8);assert.equal(tokenSet(lex,255).size,16);assert.equal(tokenSet(lex,1).size,9);
});
