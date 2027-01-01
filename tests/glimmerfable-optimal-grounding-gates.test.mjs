import test from 'node:test';
import assert from 'node:assert/strict';
import {SUBJECTS} from '../experiments/mnemonic/glimmerfable-density-first.mjs';
import {PACK} from '../experiments/mnemonic/glimmerfable-vivid-role-objects.mjs';
import {counts,traceFor} from '../experiments/mnemonic/glimmerfable-bass-ben-stories.mjs';
import {BASE_ID} from '../experiments/mnemonic/checksum-width-ablation.mjs';
import {EVIDENCE_SHA} from '../experiments/mnemonic/glimmerfable-frequency-floor.mjs';
import {wordMachine,proveSegmentation} from '../experiments/mnemonic/stateful-segmentation-proof.mjs';
import {optimiseGates,optimalCounts,audit,inspect,MODES} from '../experiments/mnemonic/glimmerfable-optimal-grounding-gates.mjs';
const groups=SUBJECTS.groups,words=groups.map(g=>g.cue);
const graph={start:'r',nodes:{r:{accept:false,edges:[{words:[...words,'unknown'],to:'v'},{words:['odd'],to:'a'}]},a:{accept:false,edges:[{words:[words[0]],to:'e'}]},v:{accept:false,edges:[{words:['danced','sang'],to:'e'}]},e:{accept:true,edges:[{words:['softly'],to:'t'}]},t:{accept:true,edges:[]}}};
const lex={groups:groups.map(g=>({setting:g.setting,strict:[g.cue],broad:[g.cue]}))};
const anchors={schema:'BFL-glimmerfable-action-anchors/1',baseId:BASE_ID,wordnetVersion:'3.0',vocabulary:words.length+5,groups:groups.map(g=>({setting:g.setting,authored:[],synset:[],troponym:[]}))};
const entry=word=>({word,lemma:'fixture',tense:'present',sense:'fixture.v.01',frames:[2],relation:'primary-synset',root:'fixture.v.01',zipf:3,syllables:2});
const extension={schema:'BFL-frame-screened-openings/1',wordnetVersion:'3.0',evidenceSha256:EVIDENCE_SHA,groups:groups.map((g,i)=>({setting:g.setting,roots:['fixture.v.01'],candidates:[entry('fixture'+String.fromCharCode(97+i)),entry('sharedfixture')]}))};
test('optimal complete-block mass equals brute force over all root assignments',()=>{
 const rows=[{word:'a',pairs:5n},{word:'b',pairs:4n},{word:'c',pairs:3n},{word:'d',pairs:2n}];
 const anchors=[{word:'a',pairs:5n},{word:'b',pairs:3n},{word:'c',pairs:1n}];
 const r=optimiseGates(rows,anchors);
 const lookup=new Map(anchors.map(x=>[x.word,x.pairs]));
 let best=0n;
 for(let mask=0;mask<1<<rows.length;mask++){
  const n=rows.reduce((sum,x,i)=>sum+((mask&(1<<i))?(lookup.get(x.word)??0n)*r.F:x.pairs*r.A),0n);
  if(n>best)best=n;
 }
 assert.equal(r.B,best);assert.deepEqual([...r.early],['a','b']);assert.deepEqual([...r.defer],['c','d']);
 assert.equal(r.H,8n);assert.equal(r.M,5n);
 assert.throws(()=>optimiseGates(rows,[{word:'unknown',pairs:1n}]));
 assert.throws(()=>optimiseGates(rows,[{word:'a',pairs:6n}]));
 const tied=optimiseGates([{word:'a',pairs:2n},{word:'b',pairs:2n}],[{word:'a',pairs:1n},{word:'b',pairs:1n}]);
 assert.deepEqual([...tied.early],['a','b']);assert.equal(tied.M,0n);
});
test('exact block and prefix recurrence agrees with an independent state oracle',()=>{
 const A=4n,F=9n,H=3n,M=5n;
 for(const mode of MODES){
  const got=optimalCounts([2n,3n],A,F,H,M,mode,40);
  function suffix(n,s){
   if(n<0)return 0n;
   if(n===0)return s==='debt'?0n:1n;
   if(s==='split')return H*suffix(n-1,'free')+M*suffix(n-1,'debt');
   if(s==='free'||s==='debt')return (s==='free'?F:A)*suffix(n-1,mode==='one-per-two'?'split':'last');
   if(s==='last')return F*suffix(n-1,'anchor');
   if(s==='anchor')return A*suffix(n-1,'before');
   return F*suffix(n-1,'split');
  }
  for(let w=0;w<=40;w++){
   const l=w%2?3:2;
   assert.equal(got[w],w<l?0n:8n*[2n,3n][l-2]*suffix((w-l)/2,mode==='one-per-two'?'split':'anchor'));
  }
 }
});
test('second-word anchor satisfies early gate, debt must complete, parity remains unique',()=>{
 for(const mode of MODES){
  const b=audit(graph,lex,anchors,extension,'strict',mode),trace=traceFor(b.resource);
  assert.deepEqual(counts(b.resource,40),b.total.slice(0,41));
  assert.ok(b.total.every((n,w)=>n>=b.baselineTotal[w]));
  assert.equal(proveSegmentation(wordMachine(b.resource)).status,'unambiguous');
  assert.ok(b.gates.early.has('odd'));assert.ok(b.gates.defer.has('unknown'));
  const alias=PACK.aliases[PACK.scenes.find(s=>s.id===groups[0].setting).characters[0]];
  const opening=alias[0].toUpperCase()+alias.slice(1)+' '+b.selected.assigned[0][0]+'.';
  const hit=words[0][0].toUpperCase()+words[0].slice(1)+' danced.',miss='Unknown danced.',second='Odd '+words[0]+'.';
  const prefix=mode==='one-per-two'?[opening]:[opening,hit,miss];
  const render=(...tail)=>[...prefix,...tail].join(' ');
  assert.equal(trace(render(miss)),null);
  assert.equal(trace(render(miss,miss)),null);
  assert.equal(inspect(render(second),b,trace).secondWordSatisfied,1);
  assert.equal(inspect(render(second,miss),b,trace).earlyCount,1);
  assert.equal(inspect(render(miss,hit),b,trace).deferredCount,1);
 }
});
