import test from 'node:test';
import assert from 'node:assert/strict';
import {exclusiveEvents,eventCounts,reserveEventSlot,verifyEventTrace,reserveCommandSlot,verifyCommandTrace} from '../experiments/mnemonic/glimmerfable-event-quota.mjs';
import {projectedMass} from '../experiments/mnemonic/glimmerfable-broad-tail-census.mjs';
import {materializeProjected} from '../experiments/mnemonic/glimmerfable-direct-tail-materialization.mjs';
import {traceFor} from '../experiments/mnemonic/glimmerfable-bass-ben-stories.mjs';
import {wordMachine,proveSegmentation} from '../experiments/mnemonic/stateful-segmentation-proof.mjs';
const empty={start:'r',nodes:{r:{accept:false,edges:[]}}};
const desc=[{id:'image',first:['cat','blue'],second:['bell','drum']}];
const events=[{id:'past',first:['cat','dog'],second:['bell','jumped']}];
const scores=new Map(['cat','dog','blue','bell','drum','jumped'].map(w=>[w,400]));
const syllables=new Map([...scores.keys()].map(w=>[w,1])),anchors=new Set(['cat','bell']);
const opening={start:'r',nodes:{r:{accept:false,edges:[{words:['ben'],to:'s'}]},s:{accept:false,edges:[{words:['danced'],to:'e'},{words:['found'],to:'o'}]},o:{accept:false,edges:[{words:['drum'],to:'e'}]},e:{accept:true,edges:[]}}};
const parent={sentences:[{id:'character-first',graph:opening}],stories:[{id:'story',states:[{accept:false,edges:[{grammar:'character-first',to:1,maxWords:3}]}]}]};
const project=groups=>projectedMass(empty,groups,anchors,scores,syllables,4,250,{retainLanguages:true});
test('exclusive events subtract overlapping descriptive strings exactly',()=>{
 const u=project([...desc,...events]),only=exclusiveEvents(project(events),project(desc),u);
 assert.equal(only.mass,3n);
 assert.deepEqual(JSON.parse(only.rows.get('cat')),['jumped']);
 assert.deepEqual(JSON.parse(only.rows.get('dog')),['bell','jumped']);
 assert.throws(()=>exclusiveEvents(project(events),project(desc),project(desc)));
});
test('event slot preserves grounding and exact continuation count without allowing descriptors',()=>{
 const u=project([...desc,...events]),built=materializeProjected(parent,u,'four-of-ten');
 assert.equal(built.reason,null);
 const only=exclusiveEvents(project(events),project(desc),u),q=reserveEventSlot(built,only);
 assert.equal(q.reason,null);assert.equal(q.eventPairs,'3');
 assert.equal(q.total[6],u.A*3n);assert.ok(q.total[6]<built.total[6]);
 assert.equal(proveSegmentation(wordMachine(q.resource)).status,'unambiguous');
 const trace=traceFor(q.resource);
 assert.ok(trace('Ben danced. Cat bell. Cat jumped.'));
 assert.equal(verifyEventTrace(trace('Ben danced. Cat bell. Cat jumped.')),1);
 assert.ok(!trace('Ben danced. Cat bell. Blue drum.'));
 assert.ok(trace('Ben danced. Cat bell.'));
 assert.equal(verifyEventTrace(trace('Ben danced. Cat bell.')),0);
});
test('prefix recurrence includes event after the first anchor; trace audit fails closed',()=>{
 assert.deepEqual(eventCounts([1n,1n],[2n,5n,1n,3n],3n,12).filter((_,i)=>i%2===0),[0n,1n,2n,6n,6n,66n,330n]);
 assert.throws(()=>verifyEventTrace(['opening','anchor','ordinary']));
 assert.equal(verifyEventTrace(['opening','anchor','quota-event-0','gate','tail','tail','anchor','quota-event-1']),2);
});

test('both quota slots preserve exact counts and disjoint surface families',()=>{
 const commands=[{id:'command',first:['ring'],second:['bell','drum']}];
 scores.set('ring',400);syllables.set('ring',1);
 const u=project([...desc,...events,...commands]),built=materializeProjected(parent,u,'four-of-ten');
 const e=reserveEventSlot(built,exclusiveEvents(project(events),project([...desc,...commands]),u));
 const q=reserveCommandSlot({...built,...e},exclusiveEvents(project(commands),project([...desc,...events]),u));
 assert.equal(q.reason,null);assert.equal(q.commandPairs,'2');
 assert.equal(q.total[10],e.total[10]);assert.ok(q.total[12]<e.total[12]);
 assert.equal(proveSegmentation(wordMachine(q.resource)).status,'unambiguous');
 const trace=traceFor(q.resource),s='Ben danced. Cat bell. Cat jumped. Cat bell. Cat bell. ';
 assert.ok(trace(s+'Ring bell.'));
 assert.equal(verifyCommandTrace(trace(s+'Ring bell.')),1);
 assert.equal(verifyEventTrace(trace(s+'Ring bell.')),1);
 assert.ok(!trace(s+'Cat bell.'));
 assert.equal(verifyCommandTrace(trace(s.trimEnd())),0);
 assert.throws(()=>verifyCommandTrace(['opening','anchor','quota-event-0','gate','tail','ordinary']));
 assert.equal(reserveCommandSlot({...built,...e},{rows:new Map(),mass:0n,partitions:0}).reason,'no-exclusive-commands');
});
test('command mass replaces only the complete five-pair cycle factor',()=>{
 const ordinary=eventCounts([1n,1n],[2n,5n,1n,3n],3n,22);
 const q=eventCounts([1n,1n],[2n,5n,1n,3n],3n,22,2n);
 assert.deepEqual(q.slice(0,12),ordinary.slice(0,12));
 assert.equal(q[12],132n);assert.equal(q[22],132n**2n);
});
