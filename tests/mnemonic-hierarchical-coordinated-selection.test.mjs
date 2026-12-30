import test from 'node:test';
import assert from 'node:assert/strict';
import {select,chooseEdges,fixtures,SEEDS,summarize} from '../experiments/mnemonic/hierarchical-coordinated-selection.mjs';
import {createHash} from 'node:crypto';
const cells=()=>Array.from({length:8},(_,i)=>({edge:Math.floor(i/2),strength:i%2?256:64,anchor:0,exposure:[i/10,i/10],batches:[0,1].map(index=>({index,status:'qualified',native:[0,0],shared:[0,0]}))}));
test('separate edge, batch and strength choices',()=>{
 const c=cells();c[1].batches[1].native=[.2,.2];c[3].batches[0].native=[.3,.3];c[3].batches[1].native=[.4,.4];c[0].batches.forEach(b=>b.native=[.5,.5]);c[6].batches.forEach(b=>b.shared=[.6,.6]);
 const x=select(c);assert.deepEqual(x.random,{edge:0,strength:256,batch:0});
 assert.deepEqual(x['native-edge'],{edge:1,strength:256,batch:0});
 assert.deepEqual(x['native-batch'],{edge:0,strength:256,batch:1});
 assert.deepEqual(x['native-edge-batch'],{edge:1,strength:256,batch:1});
 assert.deepEqual(x['native-strength'],{edge:0,strength:64,batch:0});
 assert.deepEqual(x['native-hierarchy'],{edge:0,strength:64,batch:0});
 assert.deepEqual(x['shared-hierarchy'],{edge:3,strength:64,batch:0});
 assert.deepEqual(x.exposure,{edge:3,strength:256,batch:0});
});
test('strict retention, missing anchor and complete-cell comparison',()=>{
 const c=cells();c[1].batches[0]={index:0,status:'rejected'};c[1].batches[1].native=[.9,.9];const x=select(c);
 assert.equal(x.random,null);assert.deepEqual(x['native-batch'],{edge:0,strength:256,batch:1});assert.equal(x['native-retain'],'reference');assert.deepEqual(x['native-hierarchy'],{edge:0,strength:64,batch:0});
 c[0].batches[0].assessment=[1,1];assert.throws(()=>select(c));
});
test('sample distinct pairs and new fixture domains',()=>{
 const edges=chooseEdges(Array.from({length:8},(_,i)=>({edges:[i]})),n=>n-1);assert.equal(new Set(edges.map(JSON.stringify)).size,4);
 const h=x=>createHash('sha256').update(x).digest('hex'),xs=SEEDS.flatMap(s=>[['gate',8],['development',32],['assessment',64]].flatMap(([p,n])=>fixtures(s,p,n,h)));
 assert.equal(xs.length,1664);assert.equal(new Set(xs).size,1664);
 assert.equal(summarize([]).byArm.random.byWidth[32],null);
});
