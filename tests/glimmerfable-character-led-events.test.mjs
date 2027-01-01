import test from 'node:test';
import assert from 'node:assert/strict';
import {compileCountedGrammar} from '../experiments/mnemonic/counted-grammar.mjs';
import {SUBJECTS} from '../experiments/mnemonic/glimmerfable-density-first.mjs';
import {PACK} from '../experiments/mnemonic/glimmerfable-vivid-role-objects.mjs';
import {CAPTIONS} from '../experiments/mnemonic/glimmerfable-compact-scene-openings.mjs';
import {counts,traceFor} from '../experiments/mnemonic/glimmerfable-bass-ben-stories.mjs';
import {VERBS,sceneSubjects} from '../experiments/mnemonic/glimmerfable-fused-scene-events.mjs';
import {characterGraph,audit,inspect,MODES} from '../experiments/mnemonic/glimmerfable-character-led-events.mjs';
const groups=SUBJECTS.groups;
const extras=['amber','bronze','copper','diamond','emerald','flint','garnet','jade'];
const common=['quartz','ruby','sapphire','topaz','opal','agate','onyx','pearl'];
const all=[...groups.map(g=>g.cue),...extras,...common];
const graph={start:'r',nodes:{r:{accept:false,edges:[{words:all,to:'v'}]},v:{accept:false,edges:[{words:['danced','sang'],to:'e'}]},e:{accept:true,edges:[{words:['softly'],to:'t'}]},t:{accept:true,edges:[]}}};
const lex={groups:groups.map((g,i)=>({setting:g.setting,strict:[g.cue,extras[i]],broad:[g.cue,extras[i],...common]}))};
const roles=i=>PACK.scenes.find(s=>s.id===groups[i].setting).characters.map(c=>PACK.aliases[c]);
const sentence=ws=>ws[0][0].toUpperCase()+ws[0].slice(1)+' '+ws.slice(1).join(' ')+'.';
test('character grammar admits exactly the scene memberships, even with shared characters',()=>{
 const subjects=sceneSubjects(lex,'broad',true).subjects;
 const {graph:g,perScene}=characterGraph(subjects),[row]=compileCountedGrammar('cast',g).rows;
 assert.equal(perScene,26n*128n*4n);assert.equal(row.capacity,8n*perScene);
 for(const [i,words] of subjects.entries())for(const w of words)for(const verb of VERBS.verbs)for(const role of Object.values(PACK.aliases)){
  const ws=[role,verb,w],rank=row.rankWords(ws);
  if(roles(i).includes(role)){assert.notEqual(rank,null);assert.deepEqual(row.unrankWords(rank),ws);}
  else assert.equal(rank,null);
 }
 const bad=structuredClone(subjects);bad[1][0]=bad[0][0];assert.throws(()=>characterGraph(bad));
 const alias=structuredClone(subjects);alias[0][0]=Object.values(PACK.aliases)[0];assert.throws(()=>characterGraph(alias));
});
test('all orientation arms have exact balanced counts and unchanged global tail',()=>{
 for(const policy of ['strict','broad'])for(const mode of MODES){
  const built=audit(graph,lex,policy,mode),{resource,openingRadices,byBranch}=built;
  const per=BigInt(built.subjects[0].length)*128n*4n;
  assert.deepEqual(openingRadices,[mode==='bidirectional-mixed'?16n:0n,mode==='character-first'?per:2n*per]);
  assert.deepEqual(counts(resource,64),built.total.slice(0,65));
  assert.ok(byBranch.every(b=>b.every((n,w)=>n===byBranch[0][w])));
  assert.equal(built.total[2],8n*openingRadices[0]);assert.equal(built.total[3],8n*openingRadices[1]);
  const trace=traceFor(resource);
  for(const [i,g] of groups.entries()){
   const a=roles(i)[0],w=built.subjects[i][0],v=VERBS.verbs[0],tail=sentence([g.cue,'danced']);
   const reverse=sentence([a,v,w]),forward=sentence([w,v,a]),cap=sentence([CAPTIONS.groups[i].cues[0],a]);
   assert.equal(inspect(reverse+' '+tail,built,mode,trace).form,'character-first');
   assert.equal(inspect(reverse,built,mode,trace).setting,g.setting);
   assert.equal(Boolean(trace(forward)),mode!=='character-first');
   if(mode!=='character-first')assert.equal(inspect(forward,built,mode,trace).form,'scene-first');
   assert.equal(Boolean(trace(cap)),mode==='bidirectional-mixed');
   if(mode==='bidirectional-mixed')assert.equal(inspect(cap,built,mode,trace).form,'caption');
   const foreign=Object.values(PACK.aliases).find(x=>!roles(i).includes(x));
   assert.equal(trace(sentence([foreign,v,w])),null);
   assert.equal(trace(reverse+' Unknown danced.'),null);
  }
 }
});
