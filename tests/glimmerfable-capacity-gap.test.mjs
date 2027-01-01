import test from 'node:test';
import assert from 'node:assert/strict';
import {relaxedCounts,extraRequired,relaxedRadices,gapReceipt} from '../experiments/mnemonic/glimmerfable-capacity-gap.mjs';
import {counts} from '../experiments/mnemonic/glimmerfable-bass-ben-stories.mjs';
const graph=ws=>({start:'0',nodes:Object.fromEntries(Array.from({length:ws.length+1},(_,i)=>[String(i),{accept:i===ws.length,edges:i===ws.length?[]:[{words:[ws[i]],to:String(i+1)}]}]))});
const edge=(grammar,to,maxWords)=>({grammar,to,maxWords});
test('state-free envelope includes grounded and deferred paths and counts all projected pairs',()=>{
 const resource={sentences:[['opening',['ben','jumped']],['pair',['silver','bell']],['borrow',['velvet','drum']],['branching-events',['flava','found','bell']]].map(([id,ws])=>({id,graph:graph(ws)})),stories:[{id:'story',states:[{accept:false,edges:[edge('opening',1,2)]},{accept:true,edges:[edge('pair',1,2),edge('borrow',2,2),edge('branching-events',1,3)]},{accept:false,edges:[edge('pair',1,2),edge('branching-events',1,3)]}]}]};
 const {opening,radices}=relaxedRadices(resource,3n);
 assert.deepEqual(opening,[1n,0n]);assert.deepEqual(radices,[[2,3n],[3,1n]]);
 const total=counts(resource,22),upper=relaxedCounts(opening,radices);
 assert.ok(upper.every((n,w)=>n>=total[w]));
 assert.ok(upper[4]>total[4]);
 const report=gapReceipt(resource,total,3n);
 assert.ok(report.targets.every(t=>t.groundingOnlyInsufficient));
 assert.throws(()=>relaxedRadices(resource,1n));
});
test('minimum added alternatives is exact and handles impossible widths',()=>{
 const opening=[1n,0n],radices=[[2,2n]];
 for(const [w,target,width] of [[6,100n,2],[8,100n,3],[5,20n,3],[6,4n,2]]){
  const n=extraRequired(opening,radices,w,target,width);
  assert.ok(n!==null);
  assert.ok(relaxedCounts(opening,radices,w,width,n)[w]>=target);
  if(n>0n)assert.ok(relaxedCounts(opening,radices,w,width,n-1n)[w]<target);
 }
 assert.equal(extraRequired(opening,radices,7,100n,2),null);
});
