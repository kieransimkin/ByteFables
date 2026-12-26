import test from 'node:test';
import assert from 'node:assert/strict';
import {buildExpandedStudy,packets,summarize} from '../experiments/mnemonic/compact23-recall.mjs';
import {analyzeRecallTippingPoint} from '../experiments/mnemonic/compact23-recall-tipping.mjs';

const some=value=>({tag:'some',value}),none={tag:'none'};
function fakeCodec(prefix){
 const map=new Map(),flatMap=new Map();
 return {
  encode(payload){
   const words=[...payload].map(c=>String.fromCharCode(97+parseInt(c,16))).join('');
   const text=prefix+' '+words+'.';
   map.set(text,payload);flatMap.set(text.toLowerCase().replaceAll('.',''),payload);
   return text;
  },
  decode(text){return map.has(text)?some(map.get(text)):none;},
  decodeFlat(text){return flatMap.has(text)?some(flatMap.get(text)):none;}
 };
}
const codecs={compact23:fakeCodec('Blue'),control24:fakeCodec('Red')};

test('expanded study forms balance story, codec, position and participant exposure',()=>{
 const key=buildExpandedStudy(codecs,3,{itemCount:8,itemsPerParticipant:8});
 assert.equal(key.design.schema,'BFL-compact23-balanced-incomplete-block/1');
 assert.equal(key.design.appearancesPerItemPerCodec,4);
 assert.equal(key.design.plannedMinutesPerParticipant,16);
 assert.equal(key.slots.length,24);
 assert.equal(new Set(key.slots.map(x=>x.slot)).size,24);
 for(let cohort=0;cohort<3;cohort++){
  const slots=key.slots.filter(x=>x.cohort===cohort);
  assert.equal(slots.length,8);
  const byStory=new Map(),byPosition=Array.from({length:8},()=>[0,0]);
  const byStoryPosition=new Map();
  for(const slot of slots){
   const participantCodec=[0,0];
   assert.equal(slot.items.length,8);
   for(const item of slot.items){
    const codec=item.codec==='compact23'?0:1;
    participantCodec[codec]++;
    byPosition[item.position-1][codec]++;
    const story=byStory.get(item.payload)??[0,0];story[codec]++;byStory.set(item.payload,story);
    const cell=byStoryPosition.get(item.payload+':'+item.position)??[0,0];cell[codec]++;byStoryPosition.set(item.payload+':'+item.position,cell);
   }
   assert.deepEqual(participantCodec,[4,4]);
  }
  assert.equal(byStory.size,8);
  for(const counts of byStory.values())assert.deepEqual(counts,[4,4]);
  for(const counts of byPosition)assert.deepEqual(counts,[4,4]);
  for(const counts of byStoryPosition.values())assert.deepEqual(counts,[1,1]);
 }
});

test('expanded packets generalize to eight stories without exposing answers in recall packets',()=>{
 const key=buildExpandedStudy(codecs,3,{itemCount:8,itemsPerParticipant:8});
 const slot=key.slots[0],packet=packets(slot);
 assert.equal(packet.learning.items.length,8);
 assert.equal(packet.recall.items.length,8);
 assert.equal(packet.learning.studySecondsPerItem,120);
 assert.ok(packet.learning.items.every(x=>typeof x.text==='string'&&!('codec' in x)&&!('payload' in x)));
 assert.ok(packet.recall.items.every(x=>!('text' in x)&&!('codec' in x)&&!('payload' in x)));
 assert.deepEqual(Object.keys(packet.recall.items[0]).sort(),['id','position','ratings','response']);
});

test('expanded scorer validates the expanded key and feeds the tipping-point analysis',()=>{
 const key=buildExpandedStudy(codecs,3,{itemCount:8,itemsPerParticipant:8});
 const slot=key.slots[0],packet=packets(slot);
 const recall={...packet.recall,studyEndedAt:'2026-12-25T10:00:00.000Z',
  recallStartedAt:'2026-12-26T10:00:00.000Z',recallEndedAt:'2026-12-26T10:01:00.000Z',
  followedProtocol:true,items:packet.recall.items.map((item,i)=>({...item,response:i===0?null:slot.items[i].text}))};
 const summary=summarize(key,[recall],codecs);
 assert.deepEqual(summary.design,key.design);
 assert.equal(summary.plannedSlots,24);
 assert.equal(summary.submittedSlots,1);
 assert.equal(summary.observations.length,8);
 assert.equal(summary.observations.filter(x=>x.result===null).length,1);
 assert.equal(summary.completeEligiblePairs,0);
 const sensitivity=analyzeRecallTippingPoint(key,summary,{imputations:20,commonShifts:[0],differentialShifts:[-0.4,0,0.4]});
 assert.equal(sensitivity.population.plannedParticipants,24);
 assert.equal(sensitivity.population.eligibleParticipants,1);
});
