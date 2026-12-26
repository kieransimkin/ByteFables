import test from 'node:test';
import assert from 'node:assert/strict';
import { evolve } from '../experiments/mnemonic/evolve-functional.mjs';
import { founderCatalogue } from '../experiments/mnemonic/functional-founders.mjs';
test('evolution starts from distinct families and applies quality only to valid genomes',()=>{
 const r=evolve({mode:'mixed',generations:1,population:3,samples:0,seed:51,objectives:['cool','vivid']});
 assert.deepEqual(r.objectives,['cool','vivid']);
 assert.equal(r.founders.length,founderCatalogue().filter(x=>x.mode==='mixed').length);
 assert.ok(new Set(r.founders.filter(f=>f.status==='tested').map(f=>f.family)).size>=4);
 assert.ok(r.finalists.length);
 assert.ok(r.finalists.every(f=>f.report.status==='tested'&&f.holdout.status==='tested'&&f.quality.objectives.join(',')==='cool,vivid'));
 assert.ok(r.finalists.every(f=>Object.values(f.quality.objectiveValues).every(v=>v>=0&&v<=1)));
 assert.equal(r.qualityTraining.training.counts.holdout,20);
});
test('invalid objective rejected',()=>{
 assert.throws(()=>evolve({objectives:['impossible']}),/Invalid quality objectives/);
});
