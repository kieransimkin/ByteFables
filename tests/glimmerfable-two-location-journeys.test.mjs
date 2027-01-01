import test from 'node:test';
import assert from 'node:assert/strict';
import {PACK,EPISODES,JOURNEYS,routeFamilies,sceneResources,schedule,fixture,storyCoverage} from '../experiments/mnemonic/glimmerfable-two-location-journeys.mjs';
import {sceneResources as parent,fixture as oldFixture} from '../experiments/mnemonic/glimmerfable-episode-routes.mjs';
import {traceFor,counts} from '../experiments/mnemonic/glimmerfable-bass-ben-stories.mjs';
import {compileCountedGrammar} from '../experiments/mnemonic/counted-grammar.mjs';
const cap=words=>{const s=words.join(' ');return s[0].toUpperCase()+s.slice(1)+'.';};
function leg(id,actor,route=0){
 const ep=EPISODES.scenes.find(x=>x.id===id),f=routeFamilies(id)[route];
 return [cap(ep.opening),cap(['then',actor,...f.steps[0],'and',...f.actions[0]]),cap(ep.closing)];
}
test('exact grammar counts and two-episode schedule',()=>{
 const r=sceneResources(),p=parent();
 assert.equal(r.sentences.length,104);assert.equal(r.stories[0].states.length,114);
 assert.deepEqual(r.sentences.filter(x=>!/-progress$|-travel$/.test(x.id)),p.sentences.filter(x=>!x.id.endsWith('-progress')));
 for(const g of r.sentences.filter(x=>/-progress$|-travel$/.test(x.id)))assert.deepEqual(compileCountedGrammar(g.id,g.graph).rows.map(x=>[x.words,x.capacity]),g.id.endsWith('-progress')?[[8,32n]]:[[5,1n]]);
 const dp=counts(r,36);assert.ok(dp.slice(0,35).every(n=>n===0n));assert.equal(dp[35],8192n);
 assert.deepEqual(schedule(),[95,96,477,491]);
});
test('all eight directed journeys and both route choices in each leg; no skipped events or unbound focus',()=>{
 const trace=traceFor(sceneResources()),old=traceFor(parent());
 for(const trip of JOURNEYS.routes){
  const actor=PACK.aliases[trip.character],travel=cap([actor,'travelled','to',...trip.destination]);
  for(const a of [0,1])for(const b of [0,1]){
   const first=leg(trip.from,actor,a),second=leg(trip.to,actor,b),story=[...first,travel,...second].join(' ');
   assert.ok(trace(story));assert.equal(old(story),null);
   const row=storyCoverage(story,trace);
   assert.deepEqual(row.travel,{from:trip.from,to:trip.to,character:trip.character});
   assert.deepEqual(row.legs.map(l=>l.settingId),[trip.from,trip.to]);assert.ok(row.legs.every(l=>l.completed&&l.progressCharacter===trip.character));
   assert.deepEqual(row.legs.map(l=>l.routeId),[routeFamilies(trip.from)[a].routeId,routeFamilies(trip.to)[b].routeId]);
   for(const bad of [first,[...first,...second],[first[0],first[1],travel,...second],[...first,travel,...first],[...first,travel,second[0],second[2]],[...first,travel,...second,travel,...first]])assert.equal(trace(bad.join(' ')),null);
   const dest=PACK.scenes.find(x=>x.id===trip.to),other=PACK.aliases[dest.characters.find(x=>x!==trip.character)];
   assert.equal(trace([...first,travel,...leg(trip.to,other,b)].join(' ')),null);
   const named=cap([actor,dest.verbs[0],dest.objects[0]]),implicit=cap([dest.verbs[0],dest.objects[0]]);
   assert.ok(trace([...first,travel,second[0],named,implicit,second[1],second[2]].join(' ')));
   assert.equal(trace([...first,travel,second[0],implicit,second[1],second[2]].join(' ')),null);
  }
 }
});
test('invalid route, protagonist and label rejected; matched fixtures',()=>{
 const bad=structuredClone(JOURNEYS);bad.routes[0].to=bad.routes[0].from;assert.throws(()=>sceneResources(bad));
 const mismatch=structuredClone(JOURNEYS);mismatch.routes[0].character='carlos-the-bat';assert.throws(()=>sceneResources(mismatch));
 const label=structuredClone(JOURNEYS);label.routes[0].destination=['wrong','place'];assert.throws(()=>sceneResources(label));
 for(const n of [32,33])for(let i=0;i<64;i++)assert.equal(fixture(n,i),oldFixture(n,i));
});
