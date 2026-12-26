import test from 'node:test';
import assert from 'node:assert/strict';
import {makeSeed} from '../experiments/mnemonic/functional-seeds.mjs';
import {makeFixedSeed,makeRadixSeed,makeDistinctSeed,makeExactLengthProgram,makeFullRadixProgram} from '../experiments/mnemonic/functional-founders.mjs';
import {verifyConstruction} from '../experiments/mnemonic/functional-certificate.mjs';
import {compileGenome,syntheticFixtures} from '../experiments/mnemonic/functional-genome.mjs';
import {canonicalJSON} from '../experiments/mnemonic/functional-ir.mjs';
import {createFixedWordLayout,storyStructure,chooseStructured} from '../experiments/mnemonic/structured-layout.mjs';
function word(prefix,i){let s='';for(let k=0;k<3;k++){s=String.fromCharCode(97+i%26)+s;i=Math.floor(i/26);}return prefix+s;}
function fixture(){
 const base=makeSeed(),A=Array.from({length:4200},(_,i)=>word('a',i)),B=Array.from({length:4200},(_,i)=>word('b',i));
 base.resources={sentences:[{id:'fixture',graph:{start:'start',nodes:{
  start:{accept:false,edges:[{words:A,to:'object'}]},object:{accept:false,edges:[{words:B,to:'end'}]},end:{accept:true,edges:[]}
 }}}],stories:[{id:'story',states:[{accept:true,edges:[{grammar:'fixture',to:0,maxWords:2}]}]}]};
 return base;
}
test('resource-parametric constructors retain source graph and prove real schedules, all four widths',()=>{
 const source=fixture(),raw=canonicalJSON(source);
 const variants=[makeFixedSeed({source,spread:true,multiplier:17,placement:'prefix'}),makeRadixSeed({source,blockWords:2,placement:'prefix'}),makeDistinctSeed({source,blockWords:2,placement:'prefix'})];
 for(const g of variants){
  assert.equal(canonicalJSON(g.resources.sentences),canonicalJSON(source.resources.sentences));
  const cert=verifyConstruction(g);assert.equal(cert.status,'construction-verified',JSON.stringify(cert));assert.equal(cert.checksumBits,32);assert.equal(cert.sizes[0].maxWords,24);
  const c=compileGenome(g);
  for(const payload of syntheticFixtures(0)){
   const text=c.run('encode',[payload]).value;assert.equal(text.tag,'some');
   assert.equal(text.value.split(' ').length,cert.sizes.find(r=>r.size===payload.length/2).maxWords);
   assert.deepEqual(c.run('decode',[text.value]).value,{tag:'some',value:payload});
   if(cert.scheme.startsWith('distinct-sentence'))assert.equal(storyStructure(text.value).duplicateClauseFraction,0);
  }
 }
 assert.equal(canonicalJSON(source),raw);
});
test('word-only adapter is optional, strict, and uses a certified unique fixed grouping',()=>{
 const source=fixture(),g=makeDistinctSeed({source,blockWords:2}),c=compileGenome(g),layout=createFixedWordLayout(g);
 for(const payload of syntheticFixtures(0)){
  const text=c.run('encode',[payload]).value.value,flat=layout.wordsOnly(text);
  assert.equal(layout.restore(flat),text);assert.deepEqual(layout.decode(flat.toUpperCase().replaceAll(' ','\n')), {tag:'some',value:payload});
  assert.equal(c.run('decode',[flat]).value.tag,'none');
  assert.equal(layout.restore(flat+'.'),null);
  assert.equal(layout.restore(flat+' extra'),null);
 }
 assert.equal(layout.restore('Ä abc'),null);
 assert.equal(layout.restore('a'.repeat(65537)),null);
 assert.throws(()=>createFixedWordLayout(makeFixedSeed({source})),/fixed-block/);
});
test('literal schedule recognizer rejects a tampered program and insufficient capacity',()=>{
 const source=fixture(),g=makeRadixSeed({source,blockWords:2}),cert=verifyConstruction(g);
 const bad={...g,program:makeFullRadixProgram({blockWords:2,digitSchedule:[1,2,3,4]})};
 assert.equal(verifyConstruction(bad).status,'unproved');
 const changed=JSON.parse(JSON.stringify(g));
 changed.program.functions.find(f=>f.name==='checksum').body.args[2].value='1';
 assert.equal(verifyConstruction(changed).status,'unproved');
 assert.throws(()=>makeExactLengthProgram({wordSchedule:[24,24,174,180]}),/Invalid exact size schedule/);
 assert.equal(cert.status,'construction-verified');
});
test('structural preference is bounded by proxy tolerance and compact length',()=>{
 const row=(id,layout,score,words=24,duplicate=0)=>({name:id,id,layout,selectionScore:score,maxWords32:words,boundary:{worstDuplicateClauseFraction:duplicate}});
 const base=row('baseline','variable',.61),near=row('near','distinct-fixed-blocks',.60),far=row('far','fixed-blocks',.56),short=row('short','variable',.50,23);
 assert.equal(chooseStructured([base,near,far],{id:'compact',maxWords32:24}).id,'near');
 assert.equal(chooseStructured([base,near,short],{id:'compact',maxWords32:24}).id,'short');
 assert.equal(chooseStructured([base,row('repeat','fixed-blocks',.62,24,.9)],{id:'compact',maxWords32:24}).id,'baseline');
 assert.equal(chooseStructured([base,row('quality','variable',.66,40),row('unique','distinct-fixed-blocks',.655,48)],{id:'quirky',maxWords32:48}).id,'unique');
 assert.equal(chooseStructured([base,row('quality','variable',.66,40),row('unique','distinct-fixed-blocks',.63,48)],{id:'quirky',maxWords32:48}).id,'quality');
});
