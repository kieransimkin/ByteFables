import test from 'node:test';
import assert from 'node:assert/strict';
import {poolsFor,selectFrontier,targets,massAt} from '../experiments/mnemonic/glimmerfable-opening-quality-frontier.mjs';
const rows=[
 {word:'painted',zipf:4.25,syllables:2,frames:[8,9]},
 {word:'found',zipf:5.5,syllables:1,frames:[8]},
 {word:'transported',zipf:3.75,syllables:3,frames:[10]}
];
test('frontier chooses maximal integer floor and keeps infeasible syllable caps',()=>{
 const result=selectFrontier(rows,p=>1n+BigInt(p.character.length+p.scene.length),4n);
 assert.equal(result[0].selected,null);
 assert.equal(result[1].selected.floor,425);
 assert.equal(result[1].next.floor,426);assert.equal(result[1].next.feasible,false);
 assert.equal(result[2].selected.floor,425);
 assert.deepEqual(poolsFor(rows,2,425),{character:['painted','found'],scene:['painted']});
});
test('exact boundary with no extension required is labelled vacuous',()=>{
 const r=selectFrontier(rows,()=>4n,4n);
 assert.ok(r.every(x=>x.selected.floor===901&&x.next===null));
});
test('opening-only targets preserve parity and exact integer capacities',()=>{
 const total=Array(25).fill(0n);
 for(let w=21;w<=24;w++)total[w]=w%2?3n*10n:2n*20n;
 const r=targets(total,[2n,3n]);assert.equal(r.length,9);
 assert.equal(r[0].requirements[0].requiredOpening,String(((1n<<272n)+9n)/10n));
 assert.equal(r[0].requirements[1].requiredOpening,String(((1n<<280n)+19n)/20n));
});
test('opening count ignores tail resources and multiplies only added paths',()=>{
 const graph={start:'r',nodes:{r:{accept:false,edges:[{words:['ben'],to:'v'}]},v:{accept:false,edges:[{words:['found'],to:'o'}]},o:{accept:false,edges:[{words:['drum','bell'],to:'e'}]},e:{accept:true,edges:[]}}};
 const resource={sentences:[{id:'character-first',graph},{id:'tail',graph:null}],stories:[{id:'story',states:[{accept:false,edges:[{grammar:'character-first',to:1,maxWords:3}]}]}]};
 assert.equal(massAt(resource,{character:['found','painted'],scene:[]}),4n);
});
