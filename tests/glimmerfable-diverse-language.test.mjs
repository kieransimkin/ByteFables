import test from 'node:test';
import assert from 'node:assert/strict';
import {diverseLanguage,auditDiversePath,schedulePreserved} from '../experiments/mnemonic/glimmerfable-diverse-language.mjs';
import {familyMachine,structuralCapacity} from '../experiments/mnemonic/glimmerfable-structural-capacity.mjs';
import {counts} from '../experiments/mnemonic/glimmerfable-bass-ben-stories.mjs';
const graph=ws=>({start:'0',nodes:Object.fromEntries(Array.from({length:ws.length+1},(_,i)=>[String(i),{accept:i===ws.length,edges:i===ws.length?[]:[{words:[ws[i]],to:String(i+1)}]}]))});
const edge=(grammar,to,maxWords)=>({grammar,to,maxWords});
function fixture(){
 return {sentences:[
  {id:'opening',graph:graph(['carlos','jumped'])},
  {id:'pair',graph:graph(['silver','bell'])},
  {id:'borrow',graph:graph(['velvet','drum'])},
  {id:'branching-events',graph:graph(['ben','found','bell'])}
 ],stories:[{id:'story',states:[
  {accept:false,edges:[edge('opening',1,2)]},
  {accept:true,edges:[edge('pair',1,2),edge('borrow',2,2),edge('branching-events',1,3)]},
  {accept:false,edges:[edge('pair',1,2),edge('branching-events',1,3)]}
 ]}]};
}
test('diverse subset matches independently counted mixed-family mass at every width',()=>{
 const source=fixture(),before=JSON.stringify(source),q=diverseLanguage(source);
 assert.equal(q.reason,null);assert.equal(JSON.stringify(source),before);
 const full=counts(source,22),restricted=counts(q.resource,22);
 const rows=structuralCapacity(familyMachine(source),22);
 for(let w=0;w<=22;w++){assert.equal(restricted[w],rows[w].diverse);assert.ok(restricted[w]<=full[w]);}
 assert.equal(restricted[7],3n); // pair/event, event/pair, borrowed pair/event
 assert.equal(restricted[4],0n);assert.equal(restricted[5],0n);
 assert.deepEqual(diverseLanguage(source),q);
 assert.equal(diverseLanguage(source,{maxStates:1}).reason,'diversity-state-budget');
});
test('diversity never clears a grounding obligation or forces a fixed order',()=>{
 const q=diverseLanguage(fixture()).resource;
 const run=ids=>{let state=0;for(const id of ids){const e=q.stories[0].states[state].edges.find(e=>e.grammar===id);if(!e)return false;state=e.to;}return q.stories[0].states[state].accept;};
 assert.equal(run(['opening','pair','branching-events']),true);
 assert.equal(run(['opening','branching-events','pair']),true);
 assert.equal(run(['opening','borrow','branching-events']),true);
 assert.equal(run(['opening','branching-events','borrow']),false);
 assert.equal(run(['opening','pair','pair']),false);
 assert.equal(run(['opening','branching-events','branching-events']),false);
 assert.equal(auditDiversePath(['opening','pair','branching-events']),2);
 assert.throws(()=>auditDiversePath(['opening','pair','borrow']));
 const one=fixture();one.sentences=one.sentences.filter(s=>s.id!=='branching-events');
 for(const s of one.stories[0].states)s.edges=s.edges.filter(e=>e.grammar!=='branching-events');
 assert.equal(diverseLanguage(one).reason,'no-mixed-family-language');
});
test('schedule preservation requires capacity for all supported sizes including checksums',()=>{
 const total=[];total[21]=1n<<272n;total[22]=1n<<280n;total[160]=1n<<2064n;total[165]=1n<<2128n;
 assert.equal(schedulePreserved(total,[32,33,256,264],[21,22,160,165]),true);
 total[165]--;assert.equal(schedulePreserved(total,[32,33,256,264],[21,22,160,165]),false);
 total[165]++;total[21]--;assert.equal(schedulePreserved(total,[32,33,256,264],[21,22,160,165]),false);
});
