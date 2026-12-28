import test from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {ARMS,selectFront,makePublicFixtures,runMatchedArm} from '../experiments/mnemonic/matched-fitness-search.mjs';
const row=(id,c,p,s)=>({id,status:'qualified',genome:{id},selection:{coherent:c,recallDistinctiveness:p,semanticDistinctiveness:s}});
test('Pareto selection does not reward a dominated candidate and retains tradeoffs',()=>{
 const a=row('a',.9,.2,.3),b=row('b',.4,.8,.7),c=row('c',.1,.1,.1);
 assert.deepEqual(selectFront([a,b,c],ARMS[0].goals).map(x=>x.id),['a']);
 assert.deepEqual(selectFront([a,b,c],ARMS[3].goals).map(x=>x.id),['a','b']);
 assert.deepEqual(selectFront([b,a,a],ARMS[3].goals).map(x=>x.id),['a','b']);
 assert.throws(()=>selectFront([row('z',NaN,0,0)],ARMS[0].goals));
});
test('fixed arm budgets, explicit rejected and duplicate proposals, no holdout callback',()=>{
 const base=row('base',.5,.5,.5);
 for(const arm of ARMS){
  const x=runMatchedArm({arm,seed:1,generations:3,baseline:base,random:()=>()=>0,
   propose:(g,r,op)=>({op}),evaluate:g=>g.op==='rotation'?base:{id:'bad',status:'rejected',reason:'capacity'}});
  assert.equal(x.attempts.length,6);assert.equal(x.attempts.filter(x=>x.status==='duplicate').length,3);
  assert.equal(x.attempts.filter(x=>x.status==='rejected').length,3);assert.deepEqual(x.finalists,[base]);
 }
});
test('public fixture domains are deterministic, disjoint and correctly sized',()=>{
 const hash=s=>createHash('sha256').update(s).digest('hex');
 const a=makePublicFixtures(1,'selection',4,hash),b=makePublicFixtures(1,'holdout',4,hash);
 assert.deepEqual(a,makePublicFixtures(1,'selection',4,hash));
 assert.equal(new Set([...a,...b]).size,16);assert.deepEqual(a.map(x=>x.length),[64,64,64,64,66,66,66,66]);
 assert.notDeepEqual(a,makePublicFixtures(2,'selection',4,hash));
});

test('described mutation keeps proposal metadata even for a rejected candidate',()=>{
 const base=row('base',.5,.5,.5);
 const result=runMatchedArm({arm:ARMS[3],seed:1,generations:1,baseline:base,random:()=>()=>0,propose:()=>{throw Error('legacy callback must not run')},proposeDescribed:(g,r,op)=>({genome:{op},proposal:{status:'sampled',operator:op}}),evaluate:g=>g.op==='rotation'?base:{id:'bad',status:'rejected',reason:'capacity'}});
 assert.deepEqual(result.attempts.map(a=>a.proposal),[{status:'sampled',operator:'rotation'},{status:'sampled',operator:'pruning'}]);assert.deepEqual(result.attempts.map(a=>a.status),['duplicate','rejected']);assert.deepEqual(result.finalists,[base]);
});
