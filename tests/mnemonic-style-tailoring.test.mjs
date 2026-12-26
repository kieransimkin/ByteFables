import test from 'node:test';
import assert from 'node:assert/strict';
import {DEFAULT_TRACKS,validateTrack,weightedQuality,pruneVocabulary,frameCeilings,compareCandidates} from '../experiments/mnemonic/style-tailoring.mjs';
import {checkLanguageInclusion} from '../experiments/mnemonic/grammar-language-policy.mjs';
const graph={start:'root',nodes:{root:{accept:false,edges:[{words:['cats','lanterns'],to:'v'}]},v:{accept:false,edges:[{words:['dance','glimmer'],to:'end'}]},end:{accept:true,edges:[]}}};
const table={schema:'BFL-lexical-evidence/0',provenance:{fixture:true},words:Object.fromEntries(['cats','lanterns','dance','glimmer'].map((w,i)=>[w,{zipf:4+i*.2,syllables:1,phones:['K AE '+['T','L','N','M'][i]],sensory:3}]))};
test('two distinct requirements change ranking while respecting word cap externally',()=>{
 const [compact,quirky]=DEFAULT_TRACKS,a={id:'a',maxWords32:24,selectionScore:.5},b={id:'b',maxWords32:30,selectionScore:.8};
 assert.ok(compareCandidates(a,b,compact)<0);assert.ok(compareCandidates(a,b,quirky)>0);
 assert.equal(weightedQuality({coherent:1,familiarity:1,phonetic:1,vivid:1},compact),1);
 assert.throws(()=>validateTrack({...compact,weights:{unknown:1}}),/Invalid style/);
});
test('exact capacity for a four-element two-word language',()=>{
 const bounds=frameCeilings(graph);
 assert.equal(bounds[0].maxWords,288);
 assert.equal(bounds[1].maxWords,296);
});
test('lexical pruning is deterministic, deletion only and reduces capacity',()=>{
 const track=DEFAULT_TRACKS[0],a=pruneVocabulary(graph,table,track,.25),b=pruneVocabulary(graph,table,track,.25);
 assert.deepEqual(a,b);assert.deepEqual(a.removed,['cats']);assert.ok(checkLanguageInclusion(a.graph,[graph]).included);
 assert.ok(frameCeilings(a.graph)[0].maxWords>frameCeilings(graph)[0].maxWords);
 assert.equal(graph.nodes.root.edges[0].words.length,2);
});
