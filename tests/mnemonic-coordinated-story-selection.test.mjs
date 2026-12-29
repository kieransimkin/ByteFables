import test from 'node:test';
import assert from 'node:assert/strict';
import {select,fixtures,SEEDS,widthSummary,summarize} from '../experiments/mnemonic/coordinated-story-selection.mjs';
import {createHash} from 'node:crypto';
const rows=[
 {index:0,status:'qualified',localGain:.8,native:[.1,-.2],shared:[.3,.3]},
 {index:1,status:'qualified',localGain:.2,native:[.1,.1],shared:[.2,.2]},
 {index:2,status:'qualified',localGain:.1,native:[.2,.05],shared:[.4,-.1]},
 {index:3,status:'rejected',localGain:.9}
];
test('shared and native maximin choose independently; missing random stays missing',()=>{
 assert.deepEqual(select(rows,3),{random:null,local:0,'shared-story':0,'native-story':1,'native-retain':1});
});
test('retention and tie-breaking; rejects assessment fields',()=>{
 const r=rows.map(x=>x.status==='qualified'?{...x,native:[0,0]}:x);
 assert.equal(select(r,2)['native-story'],2);assert.equal(select(r,2)['native-retain'],-1);
 assert.throws(()=>select([{...rows[0],assessment:[1,1]},...rows.slice(1)],0));
});
test('all rejected is explicit retention, not an invented result',()=>{
 assert.deepEqual(select(rows.map(r=>({index:r.index,status:'rejected',localGain:0})),0),{random:null,local:null,'shared-story':null,'native-story':null,'native-retain':-1});
});
test('fixtures disjoint and missing arms explicit',()=>{
 const h=x=>createHash('sha256').update(x).digest('hex'),xs=SEEDS.flatMap(s=>['gate','development','assessment'].flatMap(p=>fixtures(s,p,8,h)));
 assert.equal(xs.length,new Set(xs).size);assert.equal(summarize([{strength:64,status:'unavailable'}])[64].byArm.random.byWidth[32],null);
});
