import test from 'node:test';
import assert from 'node:assert/strict';
import {extendShortOpenings} from '../experiments/mnemonic/glimmerfable-short-opening-materialization.mjs';
import {counts,traceFor} from '../experiments/mnemonic/glimmerfable-bass-ben-stories.mjs';
import {wordMachine,proveSegmentation} from '../experiments/mnemonic/stateful-segmentation-proof.mjs';
const pair={start:'r',nodes:{r:{accept:false,edges:[{words:['old'],to:'m'}]},m:{accept:false,edges:[{words:['bell','drum'],to:'e'}]},e:{accept:true,edges:[]}}};
const parent={sentences:[{id:'pair',graph:pair}],stories:[{id:'story',states:[{accept:false,edges:[{grammar:'pair',to:1,maxWords:2}]},{accept:true,edges:[{grammar:'pair',to:1,maxWords:2}]}]}]};
const plan={cues:['cue'],cueCapacity:'1',captions:[{word:'bright',suffixCount:2},{word:'blue',suffixCount:2}],captionCapacity:'4'};
const rows=new Map([['bright',['bell','drum']],['blue',['bell','drum']]]),cues=new Set(['cue']);
test('direct singleton and shared caption branches preserve original tails and exact counts',()=>{
 const before=JSON.stringify(parent),b=extendShortOpenings(parent,plan,rows,cues);
 assert.equal(JSON.stringify(parent),before);assert.equal(b.reason,null);assert.equal(b.addedGrammars,2);
 assert.deepEqual(counts(b.resource,6),[0n,1n,6n,2n,12n,4n,24n]);
 assert.equal(proveSegmentation(wordMachine(b.resource)).status,'unambiguous');
 const trace=traceFor(b.resource);assert.ok(trace('Cue. Old bell.'));assert.ok(trace('Blue drum. Old bell.'));assert.ok(trace('Old drum. Old bell.'));
 assert.equal(trace('Cue bell. Old bell.'),null);
});
test('reject overlapping roots and mismatched census counts',()=>{
 assert.throws(()=>extendShortOpenings(parent,{...plan,cues:['old']},rows,new Set(['old'])));
 assert.throws(()=>extendShortOpenings(parent,{...plan,cues:['blue']},rows,new Set(['blue'])));
 assert.throws(()=>extendShortOpenings(parent,{...plan,captionCapacity:'5'},rows,cues));
});
