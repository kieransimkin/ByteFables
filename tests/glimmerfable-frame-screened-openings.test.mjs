import test from 'node:test';
import assert from 'node:assert/strict';
import {SUBJECTS} from '../experiments/mnemonic/glimmerfable-density-first.mjs';
import {PACK} from '../experiments/mnemonic/glimmerfable-vivid-role-objects.mjs';
import {counts,traceFor} from '../experiments/mnemonic/glimmerfable-bass-ben-stories.mjs';
import {BASE_ID} from '../experiments/mnemonic/checksum-width-ablation.mjs';
import {EVIDENCE_SHA} from '../experiments/mnemonic/glimmerfable-frequency-floor.mjs';
import {wordMachine,proveSegmentation} from '../experiments/mnemonic/stateful-segmentation-proof.mjs';
import {selectExtension,audit,inspect} from '../experiments/mnemonic/glimmerfable-frame-screened-openings.mjs';
const groups=SUBJECTS.groups,words=groups.map(g=>g.cue);
const graph={start:'r',nodes:{r:{accept:false,edges:[{words:[...words,'unknown'],to:'v'}]},v:{accept:false,edges:[{words:['danced','sang'],to:'e'}]},e:{accept:true,edges:[{words:['softly'],to:'t'}]},t:{accept:true,edges:[]}}};
const lex={groups:groups.map(g=>({setting:g.setting,strict:[g.cue],broad:[g.cue]}))};
const anchors={schema:'BFL-glimmerfable-action-anchors/1',baseId:BASE_ID,wordnetVersion:'3.0',vocabulary:words.length+4,groups:groups.map(g=>({setting:g.setting,authored:[],synset:[],troponym:[]}))};
const entry=word=>({word,lemma:'fixture',tense:'present',sense:'fixture.v.01',frames:[2],relation:'primary-synset',root:'fixture.v.01',zipf:3,syllables:2});
const extension={schema:'BFL-frame-screened-openings/1',wordnetVersion:'3.0',evidenceSha256:EVIDENCE_SHA,groups:groups.map((g,i)=>({setting:g.setting,roots:['fixture.v.01'],candidates:[entry('fixture'+String.fromCharCode(97+i)),entry('sharedfixture')]}))};
test('balanced additional forms have unique scene ownership and reject invalid receipts',()=>{
 const r=selectExtension(extension);assert.equal(r.quota,1);assert.equal(new Set(r.assigned.flat()).size,8);
 const bad=structuredClone(extension);bad.groups[0].candidates[0].frames=[8];assert.throws(()=>selectExtension(bad));
 const empty=structuredClone(extension);empty.groups[0].candidates=[];assert.equal(selectExtension(empty).quota,0);
});
test('additional pair mass, unchanged triple mass, exact capacity and unique segmentation',()=>{
 for(const period of [3,4]){
  const b=audit(graph,lex,anchors,extension,'strict',period),trace=traceFor(b.resource);
  assert.deepEqual(counts(b.resource,40),b.total.slice(0,41));
  assert.equal(b.total[2]-b.baselineTotal[2],32n);assert.equal(b.total[3],b.baselineTotal[3]);
  assert.equal(proveSegmentation(wordMachine(b.resource)).status,'unambiguous');
  for(const [i,g] of groups.entries()){
   const alias=PACK.aliases[PACK.scenes.find(s=>s.id===g.setting).characters[0]];
   const word=b.selected.assigned[i][0];
   const text=alias[0].toUpperCase()+alias.slice(1)+' '+word+'.';
   const row=inspect(text,b,trace);assert.equal(row.newAction,true);assert.equal(row.setting,g.setting);
   const foreign=Object.values(PACK.aliases).find(w=>!PACK.scenes.find(s=>s.id===g.setting).characters.map(c=>PACK.aliases[c]).includes(w));
   assert.equal(trace(foreign[0].toUpperCase()+foreign.slice(1)+' '+word+'.'),null);
  }
 }
});
