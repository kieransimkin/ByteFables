import test from 'node:test';
import assert from 'node:assert/strict';
import {requirements,planOpenings,captionRowsFor} from '../experiments/mnemonic/glimmerfable-short-opening-census.mjs';
test('one-word cues leave exactly one extra pair versus three-word openings',()=>{
 const tail=1n<<270n;
 const r=requirements(tail,2n*tail,2n,16);
 assert.equal(r.tail,tail);assert.equal(r.cues,3n);assert.equal(r.captions,1022n);
 assert.throws(()=>requirements(1n,3n,2n,16));
});
test('disjoint existing roots and cue reservations minimise lost caption mass',()=>{
 const used=new Set(['old']),cuePool=new Set(['old','cue','busy','quiet']);
 const captionRows=new Map([['old',['a','b','c','d']],['busy',['a','b','c']],['quiet',['a']],['new',['x','y']]]);
 const p=planOpenings({used,cuePool,captionRows,requirements:{cues:2n,captions:4n},scores:new Map()});
 assert.deepEqual(p.cues,['cue','quiet']);assert.equal(p.lostCaptionCapacity,'1');assert.equal(p.feasible,true);
 assert.deepEqual(p.captions.map(c=>c.word),['busy','new']);assert.equal(p.captionCapacity,'5');
});
test('infeasible plans retain the bounded available mass',()=>{
 const p=planOpenings({used:new Set(['old']),cuePool:new Set(['old','cue']),captionRows:new Map([['cue',['a']],['x',['y']]]),requirements:{cues:2n,captions:2n},scores:new Map()});
 assert.equal(p.feasible,false);assert.equal(p.maxCues,'1');assert.equal(p.maxCaptions,'1');
});
test('caption heads must be nouns and projected pair must already contain an anchor',()=>{
 const u=new Map([['bright',{full:'["bell","run","tree"]',anchored:'["bell","run"]'}],['dance',{full:'["bell"]',anchored:'["bell"]'}],['blue',{full:'["tree"]',anchored:null}]]);
 assert.deepEqual([...captionRowsFor(u,new Set(['bright','blue']),new Set(['bell','tree']))],[['bright',['bell']]]);
});
