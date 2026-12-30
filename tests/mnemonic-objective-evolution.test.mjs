import test from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {SEEDS,DEVELOPMENT,WIDTHS,COUNTS,ARMS,fixtures,choose,evolve,objective} from '../experiments/mnemonic/objective-evolution.mjs';
const row=(id,c,a,d)=>({id,status:'qualified',development:Object.fromEntries(DEVELOPMENT.map(p=>[p,Object.fromEntries(WIDTHS.map(w=>[w,{coherent:c,absurd:a,diligent:d}]))]))});
test('separate goals and strict per-panel width floor',()=>{
 const ref=row('ref',.5,.2,.3),silly=row('silly',.5,.9,.1),careful=row('careful',.6,.3,.8);
 const bad=row('bad',.8,1,1);bad.development['development-b'][33].coherent=.49;
 const rows=[ref,silly,careful,bad];
 assert.equal(choose(rows,ref,'absurd').id,'silly');
 assert.equal(choose(rows,ref,'diligent').id,'careful');
 assert.equal(choose(rows,ref,'coherent').id,'careful');
 assert.equal(objective(bad,ref,'absurd').eligible,false);
});
test('reference retention, worst stratum first, stable ties',()=>{
 const ref=row('ref',.5,.2,.3),tie=row('tie',.5,.2,.3);
 assert.equal(choose([ref,tie],ref,'absurd').id,'ref');
 const uneven=row('uneven',.5,.9,.3);uneven.development['development-a'][32].absurd=.1;
 const steady=row('steady',.5,.3,.3);
 assert.equal(choose([ref,uneven,steady],ref,'absurd').id,'steady');
});
test('equal proposal opportunities and selected parent feeds next generation',()=>{
 const ref=row('ref',.5,.2,.3);
 for(const goal of ARMS){
  const result=evolve({goal,reference:ref,
   propose(parent,generation,slot){return {receipt:{parent:parent.id},row:row('g'+generation+'s'+slot,.5+generation*.1,.2+generation*.1,.3+generation*.1)};},
   evaluate(p){return p.row;}
  });
  assert.equal(result.history.length,2);
  assert.equal(result.history[0].attempts.length,2);
  assert.equal(result.history[1].parentId,'g1s0');
  assert.equal(result.final.id,'g2s0');
 }
});
test('rejected and no-op proposals cannot enter frontier',()=>{
 const ref=row('ref',.5,.2,.3);
 const result=evolve({goal:'absurd',reference:ref,propose(parent,generation,slot){return {receipt:{},slot};},evaluate(p){return {id:'x'+p.slot,status:p.slot?'rejected':'no-op'};}});
 assert.equal(result.final.id,'ref');
 assert.equal(result.history.flatMap(r=>r.attempts).length,4);
});
test('public fixture domain separation and widths',()=>{
 const hash=s=>createHash('sha256').update(s).digest('hex'),seen=new Set();
 for(const seed of SEEDS)for(const [split,n] of Object.entries(COUNTS)){
  const xs=fixtures(seed,split,hash);
  assert.equal(xs.length,2*n);
  for(const [i,x] of xs.entries()){
   assert.equal(x.length,i<n?64:66);
   assert.ok(!seen.has(x));seen.add(x);
  }
 }
 assert.equal(seen.size,104);
});
