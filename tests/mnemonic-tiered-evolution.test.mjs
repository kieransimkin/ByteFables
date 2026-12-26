import test from 'node:test';
import assert from 'node:assert/strict';
import { createEvolutionSession,restoreEvolutionSession } from '../experiments/mnemonic/evolve-functional.mjs';
import { trainDefaultQuality } from '../experiments/mnemonic/quality-fitness.mjs';
import { CRITERIA } from '../experiments/mnemonic/quality-model.mjs';
const pack={schema:'BFL-corpus-packs/1',provenance:{fixture:true},profiles:['a','b','c'].map((id,i)=>({
 id:'corpus-absurd-valency-test-'+id,mode:'absurd',modifiers:['bright','green','small','rusty','purple','golden'],
 groups:[{id:'things',actors:['kettles','chairs','lamps','boots','tables','plates','cups','mugs','bells','clocks','shoes','vases'].slice(i),actions:[
 {id:'advice',verbs:['advised','lectured','greeted','warned','thanked','reminded','persuaded','encouraged'],objects:['clerks','auditors','teachers','nurses','bakers','doctors','singers','painters'],objectMods:['careful','curious','nervous','happy']},
 {id:'reaction',verbs:['startled','amused','alarmed','frightened','surprised','shocked','confused','delighted'],objects:['cats','mice','dogs','birds','rabbits','foxes','wolves','owls'],objectMods:['sleepy','tiny','hungry','wild']}
 ]}]}))};
function setup(overrides={}){
 const qualityTraining=trainDefaultQuality();qualityTraining.model.corpusPacks=pack;
 const tierPolicy={every:2,limit:4,digest:'a'.repeat(64),masked:true};
 const config={mode:'absurd',population:2,samples:0,objectives:['absurd','coherent'],languagePolicy:'valency',requireConstruction:true,tierPolicy,...overrides};
 return {config,qualityTraining};
}
const scores=id=>Object.fromEntries(CRITERIA.map(k=>[k,parseInt(id.slice(0,4),16)/65535]));
const rescore=async rows=>rows.map(r=>({id:r.id,scores:scores(r.id),maskedCompatibility:.7,maskedCoverage:1}));
test('tiered selection runs only on scheduled generations and resumes deterministically',async()=>{
 const {config,qualityTraining}=setup(),a=createEvolutionSession({...config,qualityTraining});
 assert.throws(()=>a.step(),/requires stepTiered/);
 let calls=0;
 const evaluate=async(rows,fixtures)=>{calls++;assert.ok(rows.length<=4);assert.equal(fixtures.length,12);return rescore(rows);};
 assert.ok(await a.stepTiered(null,evaluate));assert.equal(calls,0);
 const state=a.snapshot(),b=restoreEvolutionSession(state,{qualityTraining});
 assert.ok(await a.stepTiered(null,evaluate));assert.equal(calls,1);
 assert.ok(await b.stepTiered(null,rescore));assert.deepEqual(a.snapshot(),b.snapshot());
 const h=a.snapshot().history.at(-1);assert.ok(h.tier.shortlisted>=2);
 assert.deepEqual(h.tier.selected,a.snapshot().population.map(r=>r.digest));
 assert.ok(a.finish().tierSurvivors.length);
 assert.throws(()=>createEvolutionSession({...config,qualityTraining,requireConstruction:false}),/Invalid tier policy/);
});
test('incomplete external score batch aborts generation without a usable partial checkpoint',async()=>{
 const {config,qualityTraining}=setup({tierPolicy:{every:1,limit:4,digest:'b'.repeat(64),masked:false}});
 const a=createEvolutionSession({...config,qualityTraining}),before=a.snapshot();
 await assert.rejects(a.stepTiered(null,async()=>[]),/Incomplete tier evaluation/);
 assert.throws(()=>a.snapshot(),/Session failed/);
 const b=restoreEvolutionSession(before,{qualityTraining});
 assert.ok(await b.stepTiered(null,rescore));
 assert.equal(b.progress().generation,1);
});
