import test from 'node:test';
import assert from 'node:assert/strict';
import { valencyRoles,valencyTriple,createTierEvaluator } from '../experiments/mnemonic/tiered-scorer.mjs';
import { trainDefaultQuality } from '../experiments/mnemonic/quality-fitness.mjs';
import { CRITERIA } from '../experiments/mnemonic/quality-model.mjs';
import { corpusFounders } from '../experiments/mnemonic/corpus-source-packs.mjs';
import { syntheticFixtures } from '../experiments/mnemonic/functional-genome.mjs';
const pack={schema:'BFL-corpus-packs/1',provenance:{fixture:true},profiles:[{id:'corpus-absurd-valency-test-v1',mode:'absurd',modifiers:['bright','green','small','rusty','purple','golden'],groups:[{id:'things',actors:['kettles','chairs','lamps','boots','tables','plates','cups','mugs','bells','clocks','shoes','vases'],actions:[
 {id:'advice',verbs:['advised','lectured','greeted','warned','thanked','reminded','persuaded','encouraged'],objects:['clerks','auditors','teachers','nurses','bakers','doctors','singers','painters'],objectMods:['careful','curious','nervous','happy']},
 {id:'reaction',verbs:['startled','amused','alarmed','frightened','surprised','shocked','confused','delighted'],objects:['cats','mice','dogs','birds','rabbits','foxes','wolves','owls'],objectMods:['sleepy','tiny','hungry','wild']}
]}]}]};
test('tiered model strips only unambiguous declared modifier positions',()=>{
 const roles=valencyRoles(pack);
 assert.equal(valencyTriple('Rusty kettles advised careful clerks.',roles),'Kettles advised clerks.');
 assert.equal(valencyTriple('Kettles startled mice.',roles),'Kettles startled mice.');
 assert.equal(valencyTriple('Curious.',roles),null);
 assert.equal(valencyTriple('Unknown kettles advised clerks.',roles),null);
});
test('batch scorer deduplicates generated sentences and triples, then aggregates finite bounded scores',async()=>{
 const model={schema:'BFL-specialist-ensemble/0',provenance:{fixture:true},surfaceModel:trainDefaultQuality().model,heads:Object.fromEntries(CRITERIA.map(k=>[k,{minilmWeight:1,surfaceWeight:0,minilm:{weights:Array(384).fill(0),bias:0}}]))};
 const genome=corpusFounders(pack)[0].build(),seen=new Set();
 const evaluator=createTierEvaluator({ensemble:model,pack,masked:true,scoreBatch:async(sentences,triples)=>{
  for(const s of sentences){assert.ok(!seen.has(s));seen.add(s);}
  return {minilm:sentences.map(()=>Array(6).fill(0)),masked:triples.map(()=>.5)};
 }});
 const a=await evaluator.evaluate([{id:'a',genome},{id:'b',genome}],syntheticFixtures(0));
 assert.deepEqual(a[0].scores,a[1].scores);assert.equal(a[0].maskedCoverage,1);
 assert.equal(a[0].maskedCompatibility,a[0].scores.cool);assert.ok(a[0].scores.cool<=.5);
 assert.equal(evaluator.stats().sentences,seen.size);
 const bad=createTierEvaluator({ensemble:model,pack,scoreBatch:async()=>({minilm:[],masked:[]})});
 await assert.rejects(bad.evaluate([{id:'a',genome}],syntheticFixtures(0)),/Invalid transformer score batch/);
});
