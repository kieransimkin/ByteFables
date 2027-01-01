import test from 'node:test';
import assert from 'node:assert/strict';
import {SUBJECTS} from '../experiments/mnemonic/glimmerfable-density-first.mjs';
import {PACK} from '../experiments/mnemonic/glimmerfable-vivid-role-objects.mjs';
import {counts,traceFor} from '../experiments/mnemonic/glimmerfable-bass-ben-stories.mjs';
import {BASE_ID} from '../experiments/mnemonic/checksum-width-ablation.mjs';
import {EVIDENCE_SHA} from '../experiments/mnemonic/glimmerfable-frequency-floor.mjs';
import {wordMachine,proveSegmentation} from '../experiments/mnemonic/stateful-segmentation-proof.mjs';
import {blockMass,requiredAnchors,adaptiveCounts,audit,inspect,MODES} from '../experiments/mnemonic/glimmerfable-adaptive-grounding.mjs';
const groups=SUBJECTS.groups,words=groups.map(g=>g.cue);
const graph={start:'r',nodes:{r:{accept:false,edges:[{words:[...words,'unknown'],to:'v'}]},v:{accept:false,edges:[{words:['danced','sang'],to:'e'}]},e:{accept:true,edges:[{words:['softly'],to:'t'}]},t:{accept:true,edges:[]}}};
const lex={groups:groups.map(g=>({setting:g.setting,strict:[g.cue],broad:[g.cue]}))};
const anchors={schema:'BFL-glimmerfable-action-anchors/1',baseId:BASE_ID,wordnetVersion:'3.0',vocabulary:words.length+4,groups:groups.map(g=>({setting:g.setting,authored:[],synset:[],troponym:[]}))};
const entry=word=>({word,lemma:'fixture',tense:'present',sense:'fixture.v.01',frames:[2],relation:'primary-synset',root:'fixture.v.01',zipf:3,syllables:2});
const extension={schema:'BFL-frame-screened-openings/1',wordnetVersion:'3.0',evidenceSha256:EVIDENCE_SHA,groups:groups.map((g,i)=>({setting:g.setting,roots:['fixture.v.01'],candidates:[entry('fixture'+String.fromCharCode(97+i)),entry('sharedfixture')]}))};
test('adaptive block exact mass and independent enumeration oracle',()=>{
 const A=2n,F=5n,R=1n;
 assert.equal(blockMass(A,F,R),13n);
 for(const mode of MODES){
  const got=adaptiveCounts([2n,3n],A,F,R,mode,40);
  function suffix(n,s){
   if(n<0)return 0n;
   if(n===0)return s==='debt'?0n:1n;
   if(s==='split')return R*suffix(n-1,'free')+(F-R)*suffix(n-1,'debt');
   if(s==='free'||s==='debt')return (s==='free'?F:A)*suffix(n-1,mode==='one-per-two'?'split':'last');
   if(s==='last')return F*suffix(n-1,'anchor');
   if(s==='anchor')return A*suffix(n-1,'before');
   return F*suffix(n-1,'split');
  }
  for(let w=0;w<=40;w++){
   const l=w%2?3:2;
   const expected=w<l?0n:8n*[2n,3n][l-2]*suffix((w-l)/2,mode==='one-per-two'?'split':'anchor');
   assert.equal(got[w],expected);
  }
 }
 assert.equal(requiredAnchors('four-of-ten',10),4);assert.equal(requiredAnchors('one-per-two',10),5);
});
test('root gates force debt completion, preserve parity and prove unique boundaries',()=>{
 for(const mode of MODES){
  const b=audit(graph,lex,anchors,extension,'strict',mode),trace=traceFor(b.resource);
  assert.deepEqual(counts(b.resource,40),b.total.slice(0,41));
  assert.equal(proveSegmentation(wordMachine(b.resource)).status,'unambiguous');
  const alias=PACK.aliases[PACK.scenes.find(s=>s.id===groups[0].setting).characters[0]];
  const opening=alias[0].toUpperCase()+alias.slice(1)+' '+b.selected.assigned[0][0]+'.';
  const hit=words[0][0].toUpperCase()+words[0].slice(1)+' danced.',miss='Unknown danced.';
  const prefix=mode==='one-per-two'?[opening]:[opening,hit,miss];
  const render=(...tail)=>[...prefix,...tail].join(' ');
  assert.equal(trace(render(miss)),null);
  assert.equal(trace(render(miss,miss)),null);
  assert.equal(inspect(render(miss,hit),b,trace).rootMisses,1);
  assert.equal(inspect(render(hit),b,trace).rootHits,1);
  assert.equal(inspect(render(hit,miss),b,trace).rootHits,1);
  assert.equal(inspect(render(miss,hit),b,trace).required,mode==='one-per-two'?1:2);
 }
});
