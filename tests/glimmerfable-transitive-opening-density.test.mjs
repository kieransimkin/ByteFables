import test from 'node:test';
import assert from 'node:assert/strict';
import {extendOpening,extendResource,openingRequirement} from '../experiments/mnemonic/glimmerfable-transitive-opening-density.mjs';
import {compileCountedGrammar} from '../experiments/mnemonic/counted-grammar.mjs';
const opening={start:'r',nodes:{r:{accept:false,edges:[{words:['ben','carlos'],to:'v'}]},v:{accept:false,edges:[{words:['danced'],to:'e'},{words:['found'],to:'o'}]},o:{accept:false,edges:[{words:['drum','trumpet'],to:'e'}]},e:{accept:true,edges:[]}}};
const tail={start:'r',nodes:{r:{accept:false,edges:[{words:['blue'],to:'s'}]},s:{accept:false,edges:[{words:['bird'],to:'e'}]},e:{accept:true,edges:[]}}};
test('exact opening expansion excludes existing terminal and transitive surfaces',()=>{
 const frozen=JSON.stringify(opening),r=extendOpening(opening,['found','danced','painted']);
 assert.deepEqual(r.before,[2n,4n]);assert.deepEqual(r.after,[2n,8n]);assert.equal(r.added,4n);
 assert.equal(JSON.stringify(opening),frozen);
 const rows=compileCountedGrammar('test',r.graph).rows;
 assert.equal(rows[1].rankWords(['ben','danced','drum']),null);
 assert.notEqual(rows[1].rankWords(['carlos','painted','trumpet']),null);
});
test('even stories unchanged; odd capacity follows exact opening multiplier',()=>{
 const resource={sentences:[{id:'character-first',graph:opening},{id:'tail',graph:tail}],stories:[{id:'story',states:[{accept:false,edges:[{grammar:'character-first',to:1,maxWords:3}]},{accept:true,edges:[{grammar:'tail',to:1,maxWords:2}]}]}]};
 const r=extendResource(resource,{character:['painted'],scene:[]});
 assert.equal(r.resource.sentences[1],resource.sentences[1]);
 assert.equal(r.resource.stories,resource.stories);
 assert.equal(r.total[22],r.old[22]);assert.equal(r.total[23],2n*r.old[23]);
});
test('exact ceiling computes the additional opening capacity, including equality',()=>{
 assert.deepEqual(openingRequirement(30n,3n,41n),{required:5n,additional:2n});
 assert.deepEqual(openingRequirement(30n,3n,30n),{required:3n,additional:0n});
 assert.throws(()=>openingRequirement(31n,3n,40n));
});

test('split verb branches with overlapping third tokens preserve all old paths and count the union exactly',()=>{
 const split={start:'r',nodes:{
  r:{accept:false,edges:[{words:['ben'],to:'v'},{words:['carlos'],to:'v'}]},
  v:{accept:false,edges:[{words:['danced'],to:'e'},{words:['found'],to:'a'},{words:['carried'],to:'b'}]},
  a:{accept:false,edges:[{words:['drum','trumpet'],to:'e'}]},
  b:{accept:true,edges:[{words:['trumpet','bell'],to:'e'}]},
  e:{accept:true,edges:[]}
 }};
 const frozen=JSON.stringify(split),r=extendOpening(split,['found','danced','carried','painted','polished']);
 assert.equal(JSON.stringify(split),frozen);
 assert.deepEqual(r.before,[4n,8n]);assert.deepEqual(r.after,[4n,20n]);assert.equal(r.added,12n);
 const before=compileCountedGrammar('old',split).rows,after=compileCountedGrammar('new',r.graph).rows;
 for(let i=0;i<before.length;i++)for(let j=0n;j<before[i].capacity;j++)assert.notEqual(after[i].rankWords(before[i].unrankWords(j)),null);
 for(const first of ['ben','carlos'])for(const verb of ['painted','polished']){
  assert.equal(after[0].rankWords([first,verb]),null);
  for(const last of ['bell','drum','trumpet'])assert.notEqual(after[1].rankWords([first,verb,last]),null);
  assert.equal(after[1].rankWords([first,verb,'guitar']),null);
 }
 assert.equal(after[1].rankWords(['ben','found','bell']),null);
 assert.equal(after[1].rankWords(['ben','carried','drum']),null);
 const unchanged=extendOpening(split,['found','danced','carried']);assert.deepEqual(unchanged.graph,split);assert.equal(unchanged.added,0n);
});
test('a sole continuation that also terminates at two words cannot gain new terminal verbs',()=>{
 const mixed=structuredClone(opening);mixed.nodes.o.accept=true;
 const r=extendOpening(mixed,['painted']);
 assert.deepEqual(r.before,[4n,4n]);assert.deepEqual(r.after,[4n,8n]);
 const rows=compileCountedGrammar('mixed',r.graph).rows;
 assert.equal(rows[0].rankWords(['ben','painted']),null);
 assert.notEqual(rows[1].rankWords(['ben','painted','drum']),null);
});
