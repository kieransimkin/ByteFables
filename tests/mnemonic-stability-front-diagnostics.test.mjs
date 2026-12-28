import test from 'node:test';
import assert from 'node:assert/strict';
import {frontDiagnostics} from '../experiments/mnemonic/stability-front-diagnostics.mjs';
import {mappingObservations} from '../experiments/mnemonic/mapping-fitness.mjs';
const fixtures=['00'.repeat(32),'01'.repeat(33)],ref=['A cat.','A dog.'];
const m=x=>mappingObservations(fixtures,ref,x);
const unchanged=m(ref),near=m(['A fox.','A fox.']),far=m(['B fox.','B fox.']);
const base={id:'base',mapping:unchanged,selectionMapping:unchanged};
const novel={id:'new',mapping:far,selectionMapping:near};
const arm=(objective,finalists,history)=>({policy:'local-random',objective,finalists,history:history.map((ids,i)=>({generation:i+1,ids}))});
test('distinguish changed search trajectories, terminal front identity and empty novelty',()=>{
 const runs=[{seed:1,arms:[arm('quality',[novel],[['base'],['new']]),arm('quality-stability',[base,novel],[['base'],['base','new']])]},{seed:2,arms:[arm('quality',[base],[['new'],['base']]),arm('quality-stability',[base],[['base'],['base']])]}];
 const x=frontDiagnostics(runs,['local-random'],'base')['local-random'];
 assert.equal(x.divergentSeeds,2);assert.equal(x.identicalFinalFrontSeeds,1);assert.equal(x.commonNovelSeedCount,1);assert.equal(x.pairs[0].firstDivergenceGeneration,2);assert.equal(x.pairs[1].firstDivergenceGeneration,1);assert.equal(x.pairs[0].sharedFinalists,1);assert.equal(x.pairs[0].unionFinalists,2);
 assert.equal(x.pairs[0].controlNovelTransfer,-.5);assert.equal(x.pairedNovelTransferDifference,0);assert.equal(x.pairs[1].controlNovelTransfer,null);
 assert.equal(frontDiagnostics(runs.slice(1),['local-random'],'base')['local-random'].pairedNovelTransferDifference,null);
});
