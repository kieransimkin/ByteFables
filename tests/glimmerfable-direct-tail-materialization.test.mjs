import test from 'node:test';
import assert from 'node:assert/strict';
import {projectedMass} from '../experiments/mnemonic/glimmerfable-broad-tail-census.mjs';
import {materializeProjected} from '../experiments/mnemonic/glimmerfable-direct-tail-materialization.mjs';
import {traceFor} from '../experiments/mnemonic/glimmerfable-bass-ben-stories.mjs';
const graph={start:'r',nodes:{r:{accept:false,edges:[{words:['cat','dog'],to:'s'}]},s:{accept:false,edges:[{words:['bell','drum'],to:'e'}]},e:{accept:true,edges:[]}}};
const groups=[{id:'a',first:['cat','blue'],second:['bell','radio']},{id:'b',first:['blue'],second:['radio','drum']}];
const scores=new Map([['cat',400],['dog',350],['blue',400],['bell',350],['drum',250],['radio',300]]);
const syllables=new Map([['cat',1],['dog',1],['blue',1],['bell',1],['drum',1],['radio',3]]);
const anchors=new Set(['blue','bell']);
const opening={start:'r',nodes:{r:{accept:false,edges:[{words:['ben','carlos','snail','alice','bob','chris','dave','eve'],to:'s'}]},s:{accept:false,edges:[{words:['danced'],to:'e'},{words:['found'],to:'o'}]},o:{accept:false,edges:[{words:['drum'],to:'e'}]},e:{accept:true,edges:[]}}};
const parent={sentences:[{id:'character-first',graph:opening}],stories:[{id:'story',states:[{accept:false,edges:[{grammar:'character-first',to:1,maxWords:3}]}]}]};
test('retained signatures exactly match the counted projected language',()=>{
 const u=projectedMass(graph,groups,anchors,scores,syllables,4,250,{retainLanguages:true});
 assert.deepEqual(JSON.parse(u.languages.get('cat').full),['bell','drum','radio']);
 assert.deepEqual(JSON.parse(u.languages.get('cat').anchored),['bell']);
 assert.equal(u.languages.get('blue').anchored,u.languages.get('blue').full);
 assert.equal(projectedMass(graph,groups,anchors,scores,syllables,4,250).languages,undefined);
});
test('direct shards preserve exact grounding and recurrence at both modes',()=>{
 const u=projectedMass(graph,groups,anchors,scores,syllables,4,250,{retainLanguages:true});
 for(const mode of ['four-of-ten','one-per-two']){
  const ordinary=materializeProjected(parent,u,mode),split=materializeProjected(parent,u,mode,{rootLimit:1});
  assert.equal(ordinary.reason,null);assert.equal(split.reason,null);
  assert.deepEqual(ordinary.total,split.total);assert.ok(split.shards>=ordinary.shards);
  const a=traceFor(ordinary.resource),b=traceFor(split.resource);
  for(const tail of ['Cat bell.','Dog drum.','Blue radio.','Dog radio.','Cat drum. Dog bell.']){
   assert.equal(Boolean(a('Ben danced. '+tail)),Boolean(b('Ben danced. '+tail)));
  }
 }
});
test('different suffix membership is not collapsed and inconsistent census fails',()=>{
 const u=projectedMass(graph,groups,anchors,scores,syllables,4,250,{retainLanguages:true});
 u.languages.get('cat').anchored='["radio"]';
 // Equal counts alone cannot certify anchor membership; the caller must
 // produce signatures from projectedMass. This corruption changes root counts.
 u.languages.get('cat').full='["bell","radio"]';
 assert.throws(()=>materializeProjected(parent,u,'one-per-two'));
});
