import test from 'node:test';
import assert from 'node:assert/strict';
import { constructiveCatalogue } from '../experiments/mnemonic/constructive-search.mjs';
import { createEvolutionSession,restoreEvolutionSession } from '../experiments/mnemonic/evolve-functional.mjs';
import { trainDefaultQuality } from '../experiments/mnemonic/quality-fitness.mjs';
import { verifyConstruction } from '../experiments/mnemonic/functional-certificate.mjs';
import { makeBandSeed } from '../experiments/mnemonic/prefix-bands.mjs';
import { evaluateGenome } from '../experiments/mnemonic/candidate-evaluation.mjs';
import { syntheticFixtures } from '../experiments/mnemonic/functional-genome.mjs';
const pack={schema:'BFL-corpus-packs/1',provenance:{fixture:true},profiles:[{
 id:'corpus-absurd-valency-constructive-test',mode:'absurd',modifiers:['green','small','rusty','purple','bright','golden'],
 groups:[{id:'things',actors:['kettles','chairs','lamps','boots','tables','plates','cups','mugs','bells','clocks','shoes','vases'],actions:[
 {id:'advice',verbs:['advised','lectured','greeted','warned','thanked','reminded','persuaded','encouraged'],objects:['clerks','auditors','teachers','nurses','bakers','doctors','singers','painters'],objectMods:['careful','curious','nervous','happy']},
 {id:'reaction',verbs:['startled','amused','alarmed','frightened','surprised','shocked','confused','delighted'],objects:['cats','mice','dogs','birds','rabbits','foxes','wolves','owls'],objectMods:['sleepy','tiny','hungry','wild']}
 ]}]}]};
test('constructive catalogue covers independent recognised program families without reducing checksum strength',()=>{
 const rows=constructiveCatalogue(pack);
 assert.equal(rows.length,5);
 for(const row of rows){const cert=verifyConstruction(row.build());assert.equal(cert.status,'construction-verified',JSON.stringify(cert));assert.equal(cert.checksumBits,32);}
 const g=makeBandSeed(rows[0].build().resources,{checkBytes:1}),model=trainDefaultQuality().model;model.corpusPacks=pack;
 assert.equal(evaluateGenome(g,{model,fixtures:syntheticFixtures(0),goals:['compact'],requireConstruction:true,languagePolicy:'valency',minChecksumBits:32}).failure.code,'checksum-strength');
});
test('constructive search is opt-in and checkpoints proposal budget',()=>{
 const qualityTraining=trainDefaultQuality();qualityTraining.model.corpusPacks=pack;
 const config={qualityTraining,mode:'absurd',population:2,samples:0,requireConstruction:true,languagePolicy:'valency',constructionSearch:true,proposalFactor:3,objectives:['compact']};
 assert.throws(()=>createEvolutionSession({...config,requireConstruction:false}),/Invalid constructive/);
 assert.throws(()=>createEvolutionSession({...config,proposalFactor:5}),/Invalid constructive/);
 const a=createEvolutionSession(config),before=a.progress().attempts;
 assert.equal(a.snapshot().founders.filter(f=>f.status==='tested').length,5);
 assert.ok(a.step());assert.equal(a.progress().attempts-before,6);
 const b=restoreEvolutionSession(a.snapshot(),{qualityTraining});
 assert.ok(a.step());assert.ok(b.step());assert.deepEqual(a.snapshot(),b.snapshot());
 const report=a.finish();
 assert.equal(report.history[0].offspring.proposals,6);
 assert.ok(report.history[0].offspring.staged<=6);
 assert.ok(report.history[0].offspring.qualified<=report.history[0].offspring.staged);
 for(const f of report.finalists){
  assert.equal(f.construction.checksumBits,32);
  assert.deepEqual(f.frameBounds,f.construction.sizes.map(({size,maxWords})=>({size,maxWords})));
  assert.ok(f.frameBounds.every(r=>r.maxWords>=f.holdout.bySize[r.size].maxWords));
 }
});
