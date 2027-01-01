import test from 'node:test';
import assert from 'node:assert/strict';
import {SUBJECTS} from '../experiments/mnemonic/glimmerfable-density-first.mjs';
import {PACK} from '../experiments/mnemonic/glimmerfable-vivid-role-objects.mjs';
import {counts,traceFor} from '../experiments/mnemonic/glimmerfable-bass-ben-stories.mjs';
import {BASE_ID} from '../experiments/mnemonic/checksum-width-ablation.mjs';
import {EVIDENCE_SHA} from '../experiments/mnemonic/glimmerfable-frequency-floor.mjs';
import {wordMachine,proveSegmentation} from '../experiments/mnemonic/stateful-segmentation-proof.mjs';
import {audit as gateAudit} from '../experiments/mnemonic/glimmerfable-optimal-grounding-gates.mjs';
import {selectLabels,expand,inspect} from '../experiments/mnemonic/glimmerfable-unified-openings.mjs';
import {optimalCounts} from '../experiments/mnemonic/glimmerfable-optimal-grounding-gates.mjs';
const groups=SUBJECTS.groups,words=groups.map(g=>g.cue);
const graph={start:'r',nodes:{r:{accept:false,edges:[{words:[...words,'unknown'],to:'v'},{words:['odd'],to:'a'}]},a:{accept:false,edges:[{words:[words[0]],to:'e'}]},v:{accept:false,edges:[{words:['danced','sang'],to:'e'}]},e:{accept:true,edges:[{words:['softly'],to:'t'}]},t:{accept:true,edges:[]}}};
const lex={groups:groups.map(g=>({setting:g.setting,strict:[g.cue],broad:[g.cue]}))};
const anchors={schema:'BFL-glimmerfable-action-anchors/1',baseId:BASE_ID,wordnetVersion:'3.0',vocabulary:words.length+5,groups:groups.map(g=>({setting:g.setting,authored:[],synset:[],troponym:[]}))};
const entry=word=>({word,lemma:'fixture',tense:'present',sense:'fixture.v.01',frames:[2],relation:'primary-synset',root:'fixture.v.01',zipf:3,syllables:2});
const extension={schema:'BFL-frame-screened-openings/1',wordnetVersion:'3.0',evidenceSha256:EVIDENCE_SHA,groups:groups.map((g,i)=>({setting:g.setting,roots:['fixture.v.01'],candidates:[entry('fixture'+String.fromCharCode(97+i)),entry('sharedfixture')]}))};
test('disjoint balanced labels exclude finite action collisions and rank by evidence',()=>{
 const pools=Array.from({length:8},(_,i)=>['label'+String.fromCharCode(97+i),'cue'+String.fromCharCode(97+i)]);
 const actions=new Map([['labela',{scene:1,tense:'past'}]]);
 const scores=new Map(pools.flatMap(p=>[[p[0],300],[p[1],400]]));
 const result=selectLabels(pools,actions,scores);
 assert.equal(result.quota,1);assert.deepEqual(result.labels,pools.map(p=>[p[1]]));
 assert.equal(result.excluded[0],1);
});
test('union adds exactly balanced pairs, preserves triples and validates both label directions',()=>{
 const parent=gateAudit(graph,lex,anchors,extension,'strict','one-per-two'),scores=new Map();
 const x=expand(parent,scores),S=BigInt(x.selectedLabels.quota);
 assert.ok(S>0n);
 assert.deepEqual(x.openingRadices,[parent.openingRadices[0]+8n*S,parent.openingRadices[1]]);
 const total=counts(x.resource,40);
 const {anchored,full,earlyAnchored,deferredFull}=parent.gateMass;
 assert.deepEqual(total,optimalCounts(x.openingRadices,...[anchored,full,earlyAnchored,deferredFull].map(BigInt),'one-per-two',40));
 assert.equal(proveSegmentation(wordMachine(x.resource)).status,'unambiguous');
 const built={...parent,...x,scores,floor:0},trace=traceFor(x.resource);
 const cap=ws=>ws[0][0].toUpperCase()+ws[0].slice(1)+' '+ws[1]+'.';
 for(const [i,labels] of x.selectedLabels.labels.entries()){
  const alias=PACK.aliases[PACK.scenes.find(s=>s.id===groups[i].setting).characters[0]];
  const word=labels[0];
  for(const [form,ws] of [['character-label',[alias,word]],['scene-label',[word,alias]]]){
   const result=inspect(cap(ws),built,trace);
   assert.equal(result.form,form);assert.equal(result.setting,groups[i].setting);assert.equal(result.openingWords,2);
  }
 }
});
