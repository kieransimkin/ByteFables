import test from 'node:test';
import assert from 'node:assert/strict';
import {choose,ORDERS,OBJECTIVES,transferFixtures,HEADS} from '../experiments/mnemonic/glimmerfable-live-priority.mjs';
import {panelFixtures} from '../experiments/mnemonic/fixed-fitness-panel.mjs';

const row=(genomeId,words,coherent,absurd,diligent)=>({genomeId,words,scores:{
 coherent,absurd,diligent,recallDistinctiveness:.5,semanticDistinctiveness:.5}});
const a=row('a',23,.9,.1,.5),b=row('b',24,.6,.9,.1),c=row('c',23,.6,.1,.9);
test('all priority orders and style-first profiles retain explicit criteria',()=>{
 assert.equal(ORDERS.length,26);
 assert.equal(new Set(ORDERS.map(o=>o.join('/'))).size,26);
 assert.equal(HEADS.length,5);
 assert.deepEqual(choose([a,b,c],OBJECTIVES),[a]);
 assert.deepEqual(choose([a,b,c],['absurd',...OBJECTIVES]),[b]);
 assert.deepEqual(choose([a,b,c],['diligent',...OBJECTIVES]),[c]);
});
test('exact ties are retained and lower word count preferred when primary',()=>{
 const duplicate={...a,genomeId:'d'};
 assert.deepEqual(choose([a,duplicate,b,c],OBJECTIVES),[a,duplicate]);
 assert.deepEqual(choose([a,b,c],['compactness',...OBJECTIVES.slice(0,3)]),[a]);
});
test('invalid priority orders, missing metrics and duplicate IDs fail closed',()=>{
 assert.throws(()=>choose([a],['absurd']));
 assert.throws(()=>choose([a,a],OBJECTIVES));
 assert.throws(()=>choose([{...a,scores:{}}],OBJECTIVES));
 assert.throws(()=>choose([{...a,words:0}],OBJECTIVES));
});
test('fresh public fixtures deterministic and disjoint from fixed panel',()=>{
 const f=transferFixtures();assert.equal(f.length,64);
 assert.deepEqual(f,transferFixtures());
 assert.equal(new Set([...f,...panelFixtures()].map(r=>r.payload)).size,128);
 for(const r of f){assert.equal(r.payload.length,2*r.bytes);assert.match(r.payload,/^[a-f0-9]+$/);}
});
