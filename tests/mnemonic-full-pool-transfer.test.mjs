import test from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {PANELS,PER_WIDTH,GOALS,fixtures,panelStats,validatePanel} from '../experiments/mnemonic/full-pool-transfer.mjs';
import {config,fixtures as oldFixtures,PANELS as OLD_PANELS} from '../experiments/mnemonic/panel-retention.mjs';
const hash=x=>createHash('sha256').update(x).digest('hex');
test('common fresh panels are disjoint and deterministic',()=>{
 const seen=new Set();
 for(const seed of config().seeds)for(const [p,n] of [['gate',8],...OLD_PANELS.map(p=>[p,8]),['assessment',64]])for(const x of oldFixtures(seed,p,n,hash))seen.add(x);
 assert.equal(seen.size,1408);
 for(const p of PANELS){const xs=fixtures(p,hash);assert.deepEqual(xs,fixtures(p,hash));assert.deepEqual(xs.map(x=>x.length),[...Array(PER_WIDTH).fill(64),...Array(PER_WIDTH).fill(66)]);for(const x of xs){assert.ok(!seen.has(x));seen.add(x);}}
 assert.equal(seen.size,1536);assert.throws(()=>fixtures('development-a',hash));
});
const rows=()=>Array.from({length:2*PER_WIDTH},(_,i)=>({width:i<PER_WIDTH?32:33,index:i%PER_WIDTH,storySha256:hash('story'+i),scores:Object.fromEntries(GOALS.map(k=>[k,.5]))}));
test('paired semantic variance is computed on matched observations, not independent score variance',()=>{
 const base=rows(),candidate=rows();for(let i=0;i<PER_WIDTH;i++)candidate[i].scores.semanticDistinctiveness=i%2?.75:.25;
 const x=panelStats(base,candidate,32);assert.equal(x.delta.semanticDistinctiveness,0);assert.equal(x.semanticPositive,16);assert.equal(x.semanticNegative,16);assert.ok(Math.abs(x.semanticPairedSampleVariance-2/31)<1e-12);
 assert.equal(panelStats(base,base,33).semanticPairedStandardError,0);
 const bad=structuredClone(candidate);bad[0].index=1;assert.throws(()=>validatePanel(bad));
});
