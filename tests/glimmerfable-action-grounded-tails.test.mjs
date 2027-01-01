import test from 'node:test';
import assert from 'node:assert/strict';
import {SUBJECTS} from '../experiments/mnemonic/glimmerfable-density-first.mjs';
import {PACK} from '../experiments/mnemonic/glimmerfable-vivid-role-objects.mjs';
import {counts,traceFor} from '../experiments/mnemonic/glimmerfable-bass-ben-stories.mjs';
import {BASE_ID} from '../experiments/mnemonic/checksum-width-ablation.mjs';
import {audit as finiteAudit,ACTIONS} from '../experiments/mnemonic/glimmerfable-finite-action-openings.mjs';
import {validateActionAnchors,expandAnchors,audit,inspect,MODES,PERIODS} from '../experiments/mnemonic/glimmerfable-action-grounded-tails.mjs';
const groups=SUBJECTS.groups,words=groups.map(g=>g.cue);
const graph={start:'r',nodes:{r:{accept:false,edges:[{words:[...words,'unknown'],to:'v'}]},v:{accept:false,edges:[{words:['danced','sang','walked','slept'],to:'e'}]},e:{accept:true,edges:[{words:['softly'],to:'t'}]},t:{accept:true,edges:[]}}};
const lex={groups:groups.map(g=>({setting:g.setting,strict:[g.cue],broad:[g.cue]}))};
const pack={schema:'BFL-glimmerfable-action-anchors/1',baseId:BASE_ID,wordnetVersion:'3.0',vocabulary:words.length+6,groups:groups.map((g,i)=>({setting:g.setting,authored:i===0?['danced']:[],synset:i===0?['danced','sang']:[],troponym:i===0?['danced','sang','walked']:[]}))};
test('validate nested frozen surface sets; reject foreign, duplicate or nonnested anchors',()=>{
 validateActionAnchors(pack,graph);
 assert.deepEqual([...expandAnchors(new Set(['kitchen']),pack,'troponym')],['kitchen','danced','sang','walked']);
 for(const mutation of [
  p=>p.groups[0].troponym.push('foreign'),
  p=>p.groups[0].synset.push('danced'),
  p=>p.groups[0].synset=['sang'],
  p=>p.groups[1].setting='missing'
 ]){const p=structuredClone(pack);mutation(p);assert.throws(()=>validateActionAnchors(p,graph));}
});
test('all phases preserve finite openings and nested exact counts; audit noun versus action hits',()=>{
 for(const period of PERIODS){
  const control=finiteAudit(graph,lex,'strict','both',period);
  let last=null;
  for(const mode of MODES){
   const built=audit(graph,lex,pack,'strict',mode,period),trace=traceFor(built.resource);
   assert.deepEqual(counts(built.resource,40),built.total.slice(0,41));
   assert.deepEqual(built.openingRadices,control.openingRadices);
   if(mode==='noun-only')assert.deepEqual(built.total,control.total);
   if(last)assert.ok(built.total.every((n,w)=>n>=last[w]));
   last=built.total;
   assert.ok(built.byBranch.every(r=>r.every((n,w)=>n===built.byBranch[0][w])));
   const alias=PACK.aliases[PACK.scenes.find(s=>s.id===groups[0].setting).characters[0]];
   const opening=alias[0].toUpperCase()+alias.slice(1)+' '+ACTIONS.groups[0].forms[0][0]+'.';
   const noun=words[0][0].toUpperCase()+words[0].slice(1)+' slept.';
   const expected=mode!=='noun-only';
   assert.equal(Boolean(trace(opening+' Unknown danced.')),expected);
   if(expected){const r=inspect(opening+' Unknown danced.',built,trace);assert.equal(r.actionOnly,1);assert.equal(r.nounAnchored,0);}
   const r=inspect(opening+' '+noun,built,trace);
   assert.equal(r.nounAnchored,1);assert.equal(r.actionOnly,0);assert.equal(r.required,1);
   assert.equal(trace(opening+' Unknown slept.'),null);
   assert.equal(Boolean(trace(opening+' Unknown walked.')),mode==='troponym');
  }
 }
});
