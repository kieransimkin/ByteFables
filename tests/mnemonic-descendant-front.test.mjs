import test from 'node:test';
import assert from 'node:assert/strict';
import {ARMS,STABILITY_ARM} from '../experiments/mnemonic/matched-fitness-search.mjs';
import {runDescendantArm} from '../experiments/mnemonic/descendant-front.mjs';
const row=(id,q,s)=>({id,status:'qualified',genome:id,selection:{coherent:q,recallDistinctiveness:q,semanticDistinctiveness:q,mappingStability:s}});
const baseline=row('base',1,1),a=row('a',.5,.8),b=row('b',.8,.5);
test('reference cannot dominate or occupy a descendant slot and remains a parent',()=>{
 let n=0;const drawn=[];
 const r=runDescendantArm({arm:STABILITY_ARM,seed:1,generations:2,baseline,random:()=>max=>{drawn.push(max);return max-1;},proposeDescribed:(g,rng,op)=>({genome:n++===0?'a':n===2?'b':'base',proposal:{op}}),evaluate:g=>({base:baseline,a,b}[g])});
 assert.deepEqual(r.history[0].parentIds,['base']);
 assert.deepEqual(r.history[0].ids,['a','b']);
 assert.deepEqual(r.history[1].parentIds,['base','a','b']);
 assert.deepEqual(r.finalists.map(f=>f.id),['a','b']);
 assert.deepEqual(drawn,[1,1,3,3]);assert.equal(r.attempts[2].parent,'b');
 assert.equal(r.attempts[2].status,'duplicate');assert.equal(r.attempts[3].status,'duplicate');
});
test('empty descendant front is explicit and retries from reference in next generation',()=>{
 let n=0;
 const r=runDescendantArm({arm:ARMS[3],seed:1,generations:2,baseline,random:()=>()=>0,proposeDescribed:()=>({genome:n++<2?'reject':'a',proposal:{}}),evaluate:g=>g==='reject'?{id:g,status:'rejected',reason:'gate'}:a});
 assert.deepEqual(r.history[0].ids,[]);assert.deepEqual(r.history[1].parentIds,['base']);assert.deepEqual(r.finalists.map(f=>f.id),['a']);
 assert.equal(r.attempts[3].status,'duplicate');
});
test('capacity is an upper bound, not a requirement to fill with dominated or failed rows',()=>{
 let n=0;const r=runDescendantArm({arm:ARMS[3],seed:1,generations:1,baseline,random:()=>()=>0,proposeDescribed:()=>({genome:n++?'b':'a',proposal:{}}),evaluate:g=>({a,b}[g])});
 assert.deepEqual(r.finalists.map(f=>f.id),['b']);
});
