import test from 'node:test';
import assert from 'node:assert/strict';
import {describedCommands,vocabularyBound,COMMAND_LIMITS} from '../experiments/mnemonic/glimmerfable-described-commands.mjs';
import {compileCountedGrammar} from '../experiments/mnemonic/counted-grammar.mjs';
const projection=rows=>({languages:new Map(Object.entries(rows).map(([w,heads])=>[w,{full:JSON.stringify(heads)}]))});
const commands=projection({ring:['bells','drums'],launch:['boats','rockets'],strike:['bells','drums']});
const descriptions=projection({silver:['bells','boats'],glowing:['rockets','bells'],tiny:['drums']});
const syllables=new Map(['ring','launch','strike','silver','glowing','tiny','bells','drums','boats','rockets'].map(w=>[w,['silver','glowing','tiny','rockets'].includes(w)?2:1]));
test('join retains only compatible command and adjective object intersections',()=>{
 const anchors=new Set(['bells','rockets','tiny']),q=describedCommands(commands,descriptions,anchors,syllables,5,new Set(['strike']));
 assert.equal(q.reason,null);assert.equal(q.mass,'4');
 const [row]=compileCountedGrammar('commands',q.graph).rows;
 assert.equal(row.words,3);assert.equal(row.capacity,4n);
 const actual=Array.from({length:Number(row.capacity)},(_,i)=>row.unrankWords(BigInt(i)).join(' ')).sort();
 assert.deepEqual(actual,['launch glowing rockets','ring glowing bells','ring silver bells','ring tiny drums']);
 assert.equal(row.rankWords(['ring','silver','boats']),null);
 assert.equal(row.rankWords(['strike','silver','bells']),null);
});
test('compiled counts agree with brute-force join across anchor, cap and root restrictions',()=>{
 for(const anchors of [new Set(),new Set(['bells']),new Set(['launch','silver','drums'])])for(const cap of [3,4,5,6])for(const blocked of [new Set(),new Set(['strike'])]){
  const expected=[];
  for(const [v,vs] of commands.languages)for(const [a,as] of descriptions.languages)for(const h of JSON.parse(vs.full)){
   if(blocked.has(v)||!JSON.parse(as.full).includes(h))continue;
   const ws=[v,a,h];if(ws.some(w=>anchors.has(w))&&ws.reduce((n,w)=>n+syllables.get(w),0)<=cap)expected.push(ws.join(' '));
  }
  const q=describedCommands(commands,descriptions,anchors,syllables,cap,blocked);
  assert.equal(BigInt(q.mass),BigInt(expected.length));
  if(expected.length){
   const [row]=compileCountedGrammar('commands',q.graph).rows;
   assert.deepEqual(Array.from({length:Number(row.capacity)},(_,i)=>row.unrankWords(BigInt(i)).join(' ')).sort(),expected.sort());
  }else assert.equal(q.reason,'no-described-commands');
 }
});
test('resource budget refuses rather than returning a partial language',()=>{
 const q=describedCommands(commands,descriptions,new Set(['bells']),syllables,6,new Set(),{...COMMAND_LIMITS,work:1});
 assert.equal(q.graph,null);assert.equal(q.reason,'described-command-resource-budget');
});
test('exact vocabulary bound distinguishes payload injectivity from checksum rank capacity',()=>{
 const q=vocabularyBound(4096,16,256,21);
 assert.equal(q.minimumPayloadWords,22);assert.equal(q.minimumConstructionWords,23);
 assert.equal(q.targetNotRuledOut,false);
 assert.equal(vocabularyBound(8192,16,256,21).targetNotRuledOut,true);
 assert.equal(vocabularyBound(8192,16,264,22).targetNotRuledOut,true);
 assert.equal(vocabularyBound(0).minimumConstructionWords,null);
});
