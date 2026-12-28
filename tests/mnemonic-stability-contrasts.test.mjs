import test from 'node:test';
import assert from 'node:assert/strict';
import {stabilityContrasts} from '../experiments/mnemonic/stability-contrasts.mjs';
import {mappingObservations} from '../experiments/mnemonic/mapping-fitness.mjs';
import {ALL_GOALS} from '../experiments/mnemonic/matched-fitness-search.mjs';
const fixtures=['00'.repeat(32),'01'.repeat(33)],ref=['A cat.','A dog.'];
const finalist=(id,text,q)=>({id,mapping:mappingObservations(fixtures,ref,text),holdoutDeltaByWidth:Object.fromEntries([32,33].map(w=>[w,Object.fromEntries(ALL_GOALS.map(k=>[k,q]))]))});
const base=finalist('base',ref,0),far=finalist('far',['B fox.','B fox.'],.2),near=finalist('near',['A fox.','A fox.'],.1);
const arm=(objective,finalists)=>({policy:'local-random',objective,finalists});
test('matched conditional contrast excludes incumbent-only seeds without imputation',()=>{
 const runs=[{seed:1,arms:[arm('quality',[far]),arm('quality-stability',[base,near])]},{seed:2,arms:[arm('quality',[far]),arm('quality-stability',[base])]}];
 const x=stabilityContrasts(runs,['local-random'],'base')['local-random'][32];
 assert.equal(x.commonNovelSeedCount,1);assert.equal(x.seedCount,2);assert.equal(x.novelDistanceDelta,-.5);assert.equal(x.allDistanceDelta,-.875);
 assert.equal(x.pairs[1].novelDistanceDelta,null);assert.ok(Math.abs(x.qualityDelta.coherent+.175)<1e-12);
 assert.equal(stabilityContrasts(runs.slice(1),['local-random'],'base')['local-random'][32].novelDistanceDelta,null);
});
