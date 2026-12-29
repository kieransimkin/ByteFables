import test from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {ARMS,PANELS,REFERENCE,config,fixtures,objectives,selectArms,summary} from '../experiments/mnemonic/panel-retention.mjs';
import {storySelectionConfig,storyFixtures} from '../experiments/mnemonic/story-selection.mjs';
const hash=x=>createHash('sha256').update(x).digest('hex');
const row=(index,a,b,d=.1)=>({index,status:'qualified',development:{panels:Object.fromEntries(PANELS.map((p,i)=>[p,{semanticDelta:{32:(i?b:a)[0],33:(i?b:a)[1]},distance:{32:d,33:d}}]))}});
const pool=()=>Array.from({length:16},(_,i)=>row(i,[-.1,-.1],[-.1,-.1]));
test('fresh disjoint panels, historical disjointness and unchanged total development budget',()=>{
 const c=config(),old=storySelectionConfig(),all=[];
 assert.equal(c.developmentPerSize*PANELS.length,old.developmentPerSize);
 for(const seed of c.seeds)for(const [split,n] of [['gate',8],...PANELS.map(p=>[p,8]),['assessment',64]]){
  const xs=fixtures(seed,split,n,hash);assert.deepEqual(xs,fixtures(seed,split,n,hash));assert.deepEqual(xs.map(x=>x.length),[...Array(n).fill(64),...Array(n).fill(66)]);all.push(...xs);
 }
 assert.equal(all.length,1408);
 for(const seed of old.seeds)for(const [split,n] of [['gate',8],['development',16],['assessment',64]])all.push(...storyFixtures(seed,split,n,hash));
 assert.equal(new Set(all).size,2816);
 assert.throws(()=>fixtures(1,'development',8,hash));
});
test('pooled winner can fail one panel; worst-panel and retention distinguish forced choices',()=>{
 const rs=pool();rs[1]=row(1,[.4,.4],[-.1,-.1]);rs[2]=row(2,[.02,.03],[.01,.04]);rs[3]=row(3,[.02,.03],[.01,.04],.05);
 assert.equal(objectives(rs[1]).worst,-.1);
 assert.deepEqual(selectArms(rs,()=>0),{random:0,pooled:1,'worst-panel':3,'retain-reference':3});
 rs[2]=row(2,[0,.03],[.01,.04]);rs[3]=row(3,[0,.03],[.01,.04],.05);
 assert.equal(selectArms(rs,()=>0)['retain-reference'],REFERENCE);
 assert.equal(selectArms(pool(),()=>7)['worst-panel'],7);
 assert.deepEqual(selectArms(pool().map(r=>({index:r.index,status:'rejected'})),()=>{throw Error('unexpected RNG');}),{random:null,pooled:null,'worst-panel':null,'retain-reference':REFERENCE});
});
test('retained reference is counted as qualified, zero effect, not missing',()=>{
 const q={coherent:0,recallDistinctiveness:0,semanticDistinctiveness:0},d=row(0,[0,0],[0,0],0).development;
 const ref={arm:'retain-reference',index:REFERENCE,status:'qualified',id:'ref',development:d,mapping:{byWidth:{32:{meanNormalizedDistance:0},33:{meanNormalizedDistance:0}}},qualityDeltaByWidth:{32:q,33:q}};
 const r=summary([{seed:1,attempts:ARMS.map(arm=>arm==='retain-reference'?ref:{arm,status:'missing',id:null})}]);
 assert.equal(r.byArm['retain-reference'].retained,1);assert.equal(r.byArm['retain-reference'].qualified,1);assert.equal(r.byArm['retain-reference'].missing,0);assert.equal(r.byArm['retain-reference'].byWidth[32].qualityDelta.semanticDistinctiveness,0);
 assert.equal(r.paired['retain-reference-minus-random'][32].semanticEffect.missing,1);
});
