import test from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {fixtures,PANELS,collect,summarize} from '../experiments/mnemonic/coordinated-full-pool-transfer.mjs';
const h=x=>createHash('sha256').update(x).digest('hex');
test('two disjoint panels',()=>{const xs=PANELS.flatMap(p=>fixtures(p,h));assert.equal(xs.length,128);assert.equal(new Set(xs).size,128);});
const byWidth=x=>Object.fromEntries([32,33].map(w=>[w,{nativeDelta:x,sharedDelta:x,sharedHit:0,nativeDistance:.1}]));
const c=(id,index,gain)=>({id,index,localGain:gain,status:'qualified',development:{byWidth:byWidth(.1)},edits:[]});
test('preserve unselected candidates and duplicate slots',()=>{
 const rows=collect([{seed:1,strength:64,status:'proposed',pool:[c('a',0,.1),c('a',1,.2),c('b',2,.3),{status:'rejected'}],choices:{random:1,local:-1}}]);
 assert.equal(rows.length,2);assert.deepEqual(rows[0].slots,[0,1]);assert.equal(rows[0].localGain,.1);assert.ok(rows[0].selected);assert.ok(!rows[1].selected);
});
test('within-pool and empty or constant strata',()=>{
 const rows=[0,1,2,3].map(i=>({seed:i<2?1:2,strength:64,selected:i%2===0,slots:[i],localGain:i,development:byWidth(i),fresh:Object.fromEntries(PANELS.map(p=>[p,{byWidth:byWidth(i)}]))}));
 const s=summarize(rows);assert.ok(Math.abs(s['64:all'].byWidth[32].localToFreshNative.withinPool-1)<1e-12);assert.equal(s['64:selected'].byWidth[32].localToFreshNative.withinPool,null);assert.equal(s['256:all'].byWidth[32].nativeMean,null);
});
