import test from 'node:test';
import assert from 'node:assert/strict';
import {filterOpenings,graphWords} from '../experiments/mnemonic/glimmerfable-whole-story-palette.mjs';
import {compileCountedGrammar} from '../experiments/mnemonic/counted-grammar.mjs';
const graph={start:'r',nodes:{r:{accept:false,edges:[{words:['ben','bat'],to:'v'}]},v:{accept:false,edges:[{words:['danced'],to:'e'},{words:['found'],to:'o'}]},o:{accept:false,edges:[{words:['drum','bell'],to:'e'}]},e:{accept:true,edges:[]}}};
const parent={sentences:[{id:'opening',graph},{id:'tail',graph}],stories:[{id:'story',states:[{accept:false,edges:[{grammar:'opening',to:1,maxWords:3}]},{accept:true,edges:[{grammar:'tail',to:1,maxWords:2}]}]}]};
test('filter every opening token, preserve old object, prune unreachable branches',()=>{
 const before=JSON.stringify(parent),a=filterOpenings(parent,new Set(['ben','found','bell']));
 assert.equal(JSON.stringify(parent),before);assert.deepEqual(a.receipts[0].before,['2','4']);assert.deepEqual(a.receipts[0].after,['0','1']);
 assert.deepEqual([...graphWords(a.parent.sentences[0].graph)].sort(),['bell','ben','found']);
 assert.equal(compileCountedGrammar('opening',a.parent.sentences[0].graph).rows[0].capacity,1n);
});
test('missing opening evidence removes empty branches explicitly',()=>{
 const a=filterOpenings(parent,new Set(['ben','found']));
 assert.equal(a.parent.sentences.length,0);assert.equal(a.parent.stories[0].states[0].edges.length,0);
 assert.deepEqual(a.receipts[0].after,['0','0']);
});
