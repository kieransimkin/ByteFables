import test from 'node:test';
import assert from 'node:assert/strict';
import {unionMass} from '../experiments/mnemonic/glimmerfable-inflected-tail-union.mjs';
import {overlayPairs} from '../experiments/mnemonic/pair-overlay.mjs';
import {compileCountedGrammar} from '../experiments/mnemonic/counted-grammar.mjs';
import {rootMass} from '../experiments/mnemonic/glimmerfable-delimited-triple-blocks.mjs';
import {anchoredGraph} from '../experiments/mnemonic/glimmerfable-grounded-density.mjs';
const graph={start:'r',nodes:{r:{accept:false,edges:[{words:['cat','dog'],to:'s'},{words:['pilot'],to:'t'}]},s:{accept:false,edges:[{words:['red','blue'],to:'e'}]},t:{accept:false,edges:[{words:['chair'],to:'e'}]},e:{accept:true,edges:[]}}};
const groups=[{id:'role',first:['cat','pilot'],second:['red','chair']},{id:'plural',first:['cat','dogs'],second:['chair','cats']},{id:'action',first:['dogs'],second:['run','chair']}];
test('independent union census matches materialised language and exact root masses for every prefix',()=>{
 for(let i=0;i<=groups.length;i++){
  const selected=groups.slice(0,i),g=i?overlayPairs(graph,selected):graph;
  for(const anchors of [new Set(['cat','chair']),new Set(['dogs','cats']),new Set(['red','dog']),new Set()]){
   const u=unionMass(graph,selected,anchors),row=compileCountedGrammar('pair',g).rows[0];
   const all=Array.from({length:Number(row.capacity)},(_,j)=>row.unrankWords(BigInt(j)));
   const hits=all.filter(ws=>ws.some(w=>anchors.has(w)));
   assert.equal(u.F,BigInt(all.length));assert.equal(u.A,BigInt(hits.length));
   const normalized=rows=>rows.map(r=>[r.word,r.pairs]).sort((a,b)=>a[0].localeCompare(b[0]));
   assert.deepEqual(normalized(u.fullRows),normalized(rootMass(g)));
   if(hits.length)assert.deepEqual(normalized(u.anchoredRows),normalized(rootMass(anchoredGraph(g,anchors,'pairs'))));
   else assert.deepEqual(u.anchoredRows,[]);
  }
 }
});
test('reject duplicate group IDs, duplicate tokens and invalid surfaces',()=>{
 assert.throws(()=>unionMass(graph,[groups[0],groups[0]],new Set()));
 assert.throws(()=>unionMass(graph,[{id:'bad',first:['cat','cat'],second:['dog']}],new Set()));
 assert.throws(()=>unionMass(graph,[{id:'bad',first:['Cat'],second:['dog']}],new Set()));
});
