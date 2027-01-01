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
