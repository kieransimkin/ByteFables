import test from 'node:test';
import assert from 'node:assert/strict';
import {namedSubjectSyllables,subjectTokenCost,auditComponent,namedComponentMass} from '../experiments/mnemonic/glimmerfable-named-subjects.mjs';
import {projectEvent,componentRadices} from '../experiments/mnemonic/glimmerfable-branching-fragments.mjs';
import {compileCountedGrammar} from '../experiments/mnemonic/counted-grammar.mjs';
const palette={aliasPolicy:'canonical-character-identity-priority-v1'};
const aliases=new Map([['flava','flava-fish'],['wob','wob-wob-the-robot']]);
const arm={allowed:['flava'],aliasEvidence:{flava:{character:'flava-fish',selection:'retained',hasSemanticEvidence:true,hasPronunciation:true,phones:['F L EY V AH','F L EY V ER']},wob:{selection:'rejected'}}};
const named=namedSubjectSyllables(palette,arm,aliases);
test('only retained and evidenced character aliases receive a syllable cost',()=>{
 assert.deepEqual([...named],[['flava',2]]);
 assert.equal(namedSubjectSyllables({},arm,aliases).size,0);
 assert.throws(()=>namedSubjectSyllables(palette,{...arm,allowed:[]},aliases));
});
test('frequency exemption is confined to the designated event subject',()=>{
 const scores=new Map([['found',350],['bell',350],['rare',100]]),syllables=new Map([['found',1],['bell',1],['rare',1]]);
 assert.equal(subjectTokenCost('flava',0,scores,syllables,250,named),2);
 assert.equal(subjectTokenCost('flava',1,scores,syllables,250,named),null);
 assert.equal(subjectTokenCost('rare',0,scores,syllables,250,named),null);
 assert.equal(auditComponent(['flava','found','bell'],true,scores,syllables,250,named),4);
 assert.throws(()=>auditComponent(['found','flava'],true,scores,syllables,250,named));
 assert.throws(()=>auditComponent(['flava','bell'],false,scores,syllables,250,named));
 assert.equal(scores.has('flava'),false);
});
test('event projection admits an evidenced subject, not unscreened objects or ungrounded events',()=>{
 const graph={start:'r',nodes:{r:{accept:false,edges:[{words:['flava','wob'],to:'v'}]},v:{accept:false,edges:[{words:['found'],to:'o'}]},o:{accept:false,edges:[{words:['bell','flava','rare'],to:'e'}]},e:{accept:true,edges:[]}}};
 const scores=new Map([['found',350],['bell',350],['rare',100]]),syllables=new Map([['found',1],['bell',1],['rare',1]]);
 const anchor=new Set(['bell']);
 assert.equal(projectEvent(graph,anchor,scores,syllables,5,250,[3],5),null);
 const g=projectEvent(graph,anchor,scores,syllables,5,250,[3],5,named);
 const [row]=compileCountedGrammar('event',g).rows;
 assert.equal(row.capacity,1n);assert.deepEqual(row.unrankWords(0n),['flava','found','bell']);
 assert.equal(projectEvent(graph,anchor,scores,syllables,3,250,[3],3,named),null);
 assert.equal(projectEvent(graph,new Set(),scores,syllables,5,250,[3],5,named),null);
});

test('named component mass counts designated roots, including absent eligible names',()=>{
 const graph={start:'r',nodes:{r:{accept:false,edges:[{words:['flava','wob'],to:'v'},{words:['pond'],to:'v'}]},v:{accept:false,edges:[{words:['danced'],to:'e'},{words:['found'],to:'o'}]},o:{accept:false,edges:[{words:['bell','flava'],to:'e'}]},e:{accept:true,edges:[]}}};
 const eligible=new Map([['flava',2],['wob',1],['ginge',1]]);
 assert.deepEqual(namedComponentMass(graph,eligible),{flava:[1n,2n],ginge:[0n,0n],wob:[1n,2n]});
 assert.deepEqual(namedComponentMass(null,eligible),{flava:[0n,0n],ginge:[0n,0n],wob:[0n,0n]});
 assert.equal(compileCountedGrammar('event',graph).rows.find(r=>r.words===3).capacity,6n);
});
