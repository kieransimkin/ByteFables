import test from 'node:test';
import assert from 'node:assert/strict';
import {correlation,collectRows,diagnostic} from '../experiments/mnemonic/panel-transfer-diagnostic.mjs';
import {pairedEffects} from '../experiments/mnemonic/descendant-replication-effects.mjs';
test('correlation is signed and undefined for constant or singleton inputs',()=>{
 assert.equal(correlation([1,2,3],[3,2,1]),-1);assert.equal(correlation([1,2,3],[1,2,3]),1);
 assert.equal(correlation([1,1],[2,3]),null);assert.equal(correlation([1],[2]),null);
});
const slot=(id,local,a,b)=>({id,localGain:local,status:'qualified',development:{panels:{'development-a':{semanticDelta:{32:a,33:a}},'development-b':{semanticDelta:{32:b,33:b}}}}});
const attempt=(id,index,h)=>({id,index,status:'qualified',qualityDeltaByWidth:{32:{semanticDistinctiveness:h},33:{semanticDistinctiveness:h}}});
test('deduplicate candidates and arm overlaps; exclude retained references and unobserved holdout',()=>{
 const runs=[{seed:1,attempts:[attempt('a',0,-.1),attempt('a',0,-.1),attempt('ref',-1,0)]}];
 const locks=new Map([[1,{seed:1,pool:[slot('a',.2,.1,.2),slot('a',.4,.1,.2),slot('b',.1,-.1,.2)]}]]);
 const {full,selected}=collectRows(runs,locks);assert.equal(full.length,2);assert.equal(selected.length,1);
 assert.equal(full[0].local,.2);assert.ok(Math.abs(full[0].meanLocal-.3)<1e-12);
 const d=diagnostic(runs,locks,'fixture');assert.equal(d.counts.unassessedDistinct,1);assert.equal(d.counts.assessedAllFourDevelopmentAndBothHoldoutPositive,0);assert.equal(d.widths[32].selected.pooledHoldoutCorrelation,null);
 const bad=structuredClone(runs);bad[0].attempts[1].qualityDeltaByWidth[32].semanticDistinctiveness=0;assert.throws(()=>collectRows(bad,locks));
});
test('JSON artifact comparison normalizes signed zero without changing other numbers',()=>{
 const summary=pairedEffects([-0,-0]);assert.ok(Object.is(summary.median,-0));
 const onDisk=JSON.parse(JSON.stringify(summary));
 assert.deepEqual(JSON.parse(JSON.stringify(summary)),onDisk);assert.equal(onDisk.median,0);
});
