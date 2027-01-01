import test from 'node:test';
import assert from 'node:assert/strict';
import {describedActorEvents} from '../experiments/mnemonic/glimmerfable-described-actor-events.mjs';
import {COMMAND_LIMITS} from '../experiments/mnemonic/glimmerfable-described-commands.mjs';
import {compileCountedGrammar} from '../experiments/mnemonic/counted-grammar.mjs';
import {structuralFamily} from '../experiments/mnemonic/glimmerfable-structural-capacity.mjs';
const projection=rows=>({languages:new Map(Object.entries(rows).map(([w,ws])=>[w,{full:JSON.stringify(ws)}]))});
const descriptions=projection({silver:['robots','cats','rocks'],golden:['robots','cats','rocks'],blue:['cats']});
const actions=projection({robots:['danced','jumped'],cats:['danced','slept']});
const syllables=new Map(Object.entries({silver:2,golden:2,blue:1,robots:2,cats:1,rocks:1,danced:1,jumped:1,slept:1}));
test('exact natural join retains plural animate subjects and grounded complete events',()=>{
 const q=describedActorEvents(descriptions,actions,new Set(['robots','slept']),syllables,5);
 const [row]=compileCountedGrammar('actor',q.graph).rows;
 assert.equal(row.capacity,7n);assert.equal(q.mass,'7');
 assert.deepEqual(q.rootMass,{silver:'3',golden:'3',blue:'1'});
 const actual=Array.from({length:Number(row.capacity)},(_,i)=>row.unrankWords(BigInt(i)).join(' ')).sort();
 assert.deepEqual(actual,['blue cats slept','golden cats slept','golden robots danced','golden robots jumped','silver cats slept','silver robots danced','silver robots jumped']);
 assert.equal(structuralFamily('branching-described-actor-events',1),'event');
});
test('syllable and root reservations are exact, not silent truncation',()=>{
 const q=describedActorEvents(descriptions,actions,new Set(['robots','slept']),syllables,4,new Set(['golden']));
 assert.equal(q.mass,'2');assert.deepEqual(q.rootMass,{silver:'1',blue:'1'});
 assert.equal(describedActorEvents(descriptions,actions,new Set(),syllables,5).reason,'no-described-actor-events');
 assert.equal(describedActorEvents(descriptions,actions,new Set(['robots']),syllables,5,new Set(),{...COMMAND_LIMITS,work:1}).reason,'described-actor-event-resource-budget');
});
test('exact counts match exhaustive enumeration across small overlapping languages',()=>{
 for(let i=0;i<24;i++){
  const anchors=new Set(['robots','cats','danced','slept','silver'].filter((_,j)=>(i>>j)&1)),cap=3+i%4,blocked=new Set(i%2?['blue']:[]);
  const expected=[];
  for(const [a,row] of descriptions.languages)if(!blocked.has(a))for(const n of JSON.parse(row.full)){
   const action=actions.languages.get(n);if(!action)continue;
   for(const v of JSON.parse(action.full))if([a,n,v].some(w=>anchors.has(w))&&[a,n,v].reduce((s,w)=>s+syllables.get(w),0)<=cap)expected.push([a,n,v].join(' '));
  }
  const q=describedActorEvents(descriptions,actions,anchors,syllables,cap,blocked);
  if(!expected.length){assert.equal(q.graph,null);continue;}
  const [row]=compileCountedGrammar('actor',q.graph).rows;
  assert.equal(row.capacity,BigInt(expected.length));
  assert.deepEqual(Array.from({length:expected.length},(_,j)=>row.unrankWords(BigInt(j)).join(' ')).sort(),expected.sort());
 }
});
