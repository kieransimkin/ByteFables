import test from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {allocate,union,select,fixtures,SEEDS,summarize,ARMS} from '../experiments/mnemonic/exposure-budget-selection.mjs';
const allocation={uniform:[4,5,6,7],targeted:[2,0,1,3]};
const make=()=>union(allocation).map(edge=>({edge,anchor:0,exposure:[(8-edge)/10,(8-edge)/10],batches:[0,1].map(index=>({index,status:'qualified',native:[edge/10+index/100,edge/10+index/100],shared:[-edge/10,-edge/10]}))}));
test('equal allocation budgets and policy choices',()=>{
 const r=select(allocation,make());
 assert.deepEqual(r.choices['uniform-anchor'],{edge:4,strength:256,batch:0});
 assert.deepEqual(r.choices['targeted-anchor'],{edge:2,strength:256,batch:0});
 assert.deepEqual(r.choices['targeted-exposure'],{edge:0,strength:256,batch:0});
 assert.deepEqual(r.choices['uniform-native'],{edge:7,strength:256,batch:1});
 assert.deepEqual(r.choices['targeted-native'],{edge:3,strength:256,batch:1});
 assert.deepEqual(r.choices['targeted-shared'],{edge:0,strength:256,batch:0});
 assert.deepEqual(r.budgets.uniform,{proposalSlots:8,qualified:8,completeCells:4,developmentPairs:512});
 assert.deepEqual(r.budgets.targeted,r.budgets.uniform);
});
test('overlapping allocation shares candidates; seeded order and exact top-four membership',()=>{
 const a=allocate(n=>n-1);
 assert.equal(a.uniform.length,4);assert.equal(new Set(a.uniform).size,4);
 assert.deepEqual([...a.targeted].sort(),[0,1,2,3]);
 assert.deepEqual(union({uniform:[0,1,4,5],targeted:[0,1,2,3]}),[0,1,2,3,4,5]);
 assert.throws(()=>union({uniform:[1,1,2,3],targeted:[0,1,2,3]}));
});
test('failed anchors are not rescued; semantic cells require both batches; no assessment fields',()=>{
 const c=make();c[0].batches[0]={index:0,status:'rejected'};c[3].batches[1]={index:1,status:'rejected'};
 const r=select(allocation,c);
 assert.equal(r.choices['targeted-exposure'],null);assert.equal(r.choices['targeted-native'].edge,2);
 assert.equal(r.budgets.targeted.qualified,6);assert.equal(r.budgets.targeted.completeCells,2);
 c[1].batches[0].assessment=[1,1];assert.throws(()=>select(allocation,c));
});
test('empty summaries and disjoint fixtures',()=>{
 const h=x=>createHash('sha256').update(x).digest('hex'),xs=SEEDS.flatMap(s=>[['gate',8],['development',32],['assessment',64]].flatMap(([p,n])=>fixtures(s,p,n,h)));
 assert.equal(xs.length,1664);assert.equal(new Set(xs).size,1664);
 const s=summarize([]);assert.equal(Object.keys(s.byArm).length,8);assert.equal(Object.keys(s.contrasts).length,12);assert.equal(s.byArm['targeted-native'].byWidth[32],null);
});
