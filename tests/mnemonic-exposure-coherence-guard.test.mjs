import test from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {select,coherenceSummary,fixtures,SEEDS,summarize} from '../experiments/mnemonic/exposure-coherence-guard.mjs';
const make=xs=>xs.map((coherence,index)=>coherence===null?{index,status:'rejected'}:{index,status:'qualified',coherence});
test('cyclic first safe and best safe, no semantic inputs',()=>{
 const r=select(make([[.2,.1],[.3,-.1],[.1,.4],[.2,.2]]),1);
 assert.deepEqual(r.choices,{exposure:1,'anchor-retain':-1,'first-feasible':2,'best-feasible':3});
 assert.equal(r.budgets['first-feasible'].decisionCoherenceScores,128);
 assert.equal(r.budgets['best-feasible'].decisionCoherenceScores,256);
 assert.equal(r.budgets.exposure.decisionCoherenceScores,0);
 assert.ok(Object.values(r.budgets).every(b=>b.decisionSemanticScores===0));
});
test('zero floor, cyclic ties, failures and retention',()=>{
 const r=select(make([[0,0],null,[0,0],[-.1,-.1]]),2);
 assert.deepEqual(r.choices,{exposure:2,'anchor-retain':2,'first-feasible':2,'best-feasible':2});
 const s=select(make([null,[-.1,0],null,[0,-.1]]),0);
 assert.deepEqual(s.choices,{exposure:null,'anchor-retain':-1,'first-feasible':-1,'best-feasible':-1});
 assert.equal(s.budgets['first-feasible'].decisionCoherenceScores,128);
 const t=make([[0,0],[0,0],[0,0],[0,0]]);t[0].native=[1,1];assert.throws(()=>select(t,0));
});
test('coherence-only observations, common reference and exact zero for identical text',()=>{
 const rows=[32,33].map(width=>({width,index:0,nativeReferenceSha256:'a'.repeat(64),nativeCandidateSha256:'b'.repeat(64),coherenceDelta:.1}));
 const ref=new Map();assert.deepEqual(coherenceSummary(rows,1,ref),{32:{coherenceDelta:.1},33:{coherenceDelta:.1}});
 assert.throws(()=>coherenceSummary([{...rows[0],nativeReferenceSha256:'c'.repeat(64)},rows[1]],1,ref));
 assert.throws(()=>coherenceSummary([{...rows[0],nativeCandidateSha256:'a'.repeat(64)},rows[1]],1));
 assert.throws(()=>coherenceSummary([{...rows[0],nativeDelta:.1},rows[1]],1));
});
test('new fixture domain and null empty summaries',()=>{
 const h=x=>createHash('sha256').update(x).digest('hex'),xs=SEEDS.flatMap(s=>[['gate',8],['development',32],['assessment',64]].flatMap(([p,n])=>fixtures(s,p,n,h)));
 assert.equal(xs.length,1664);assert.equal(new Set(xs).size,1664);
 assert.equal(summarize([]).byArm['first-feasible'].byWidth[32],null);
});
