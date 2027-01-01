import test from 'node:test';
import assert from 'node:assert/strict';
import {makeSeed} from '../experiments/mnemonic/functional-seeds.mjs';
import {makeMixedDistinctSeed,makeMixedDistinctProgram,makeFixedSeed} from '../experiments/mnemonic/functional-founders.mjs';
import {compileGenome} from '../experiments/mnemonic/functional-genome.mjs';
import {verifyConstruction} from '../experiments/mnemonic/functional-certificate.mjs';
import {createMixedWordLayout} from '../experiments/mnemonic/mixed-word-layout.mjs';
import {createPayloadUniqueWordLayout,resolvePayloads} from '../experiments/mnemonic/payload-unique-word-layout.mjs';
import {minimumSchedule,compositionCount,WIDTHS} from '../experiments/mnemonic/checksum-width-ablation.mjs';
function words(prefix){return Array.from({length:64},(_,i)=>prefix+String.fromCharCode(97+Math.floor(i/26),97+i%26));}
function source(){
 const g=makeSeed();
 g.resources={sentences:[{id:'fixture',graph:{start:'root',nodes:{
  root:{accept:false,edges:[{words:words('a'),to:'one'}]},
  one:{accept:false,edges:[{words:words('b'),to:'two'}]},
  two:{accept:true,edges:[{words:words('c'),to:'end'}]},end:{accept:true,edges:[]}
 }}}],stories:[{id:'story',states:[{accept:false,edges:[{grammar:'fixture',to:1,maxWords:3}]},{accept:true,edges:[]}]}]};
 return g;
}
test('all four checksum variants are certified, distinct, recoverable and explicit opt-in',()=>{
 const ids=new Set();
 for(const bits of WIDTHS){
  const g=makeMixedDistinctSeed({source:source(),shortWords:2,longWords:3,checkBytes:bits/8});
  const c=compileGenome(g),cert=verifyConstruction(g);
  assert.equal(cert.status,'construction-verified',JSON.stringify(cert));assert.equal(cert.checksumBits,bits);
  assert.ok(!ids.has(c.id));ids.add(c.id);
  const x='00'.repeat(32),t=c.run('encode',[x]).value;assert.equal(t.tag,'some');assert.deepEqual(c.run('decode',[t.value]).value,{tag:'some',value:x});
  assert.equal(t.value.split(' ').length,cert.sizes[0].maxWords);
  const flat=t.value.toLowerCase().replaceAll('.','');
  assert.deepEqual(createMixedWordLayout(g,{checksumBits:bits}).decode(flat),{tag:'some',value:x});
  assert.deepEqual(createPayloadUniqueWordLayout(g,{checksumBits:bits}).decode(flat),{tag:'some',value:x});
  if(bits!==32){assert.throws(()=>createMixedWordLayout(g));assert.throws(()=>createPayloadUniqueWordLayout(g));}
  const bad=structuredClone(g);bad.program.functions.find(f=>f.name==='checksum').body.args[2].value=bits===8?'2':'1';
  assert.equal(verifyConstruction(bad).status,'unproved');
 }
});
test('default mixed program is unchanged by explicit 32-bit choice; widths are bounded',()=>{
 const args={wordSchedule:[23,24,163,168],shortWords:2,longWords:3};
 assert.deepEqual(makeMixedDistinctProgram(args),makeMixedDistinctProgram({...args,checkBytes:4}));
 assert.throws(()=>makeMixedDistinctProgram({...args,checkBytes:5}));
});
test('exact-length certificate recognises each explicit width',()=>{
 const g=source();g.resources.stories[0].states=[{accept:true,edges:[{grammar:'fixture',to:0,maxWords:3}]}];
 for(const bits of WIDTHS){
  const variant=makeFixedSeed({source:g,checkBytes:bits/8,spread:true,literalCapacity:true});
  const cert=verifyConstruction(variant);assert.equal(cert.status,'construction-verified',JSON.stringify(cert));assert.equal(cert.checksumBits,bits);
 }
});
test('word schedule, parse bound and fail-closed multiple candidate policy',()=>{
 assert.deepEqual(minimumSchedule(w=>1n<<BigInt(w*12),8),[22,23,172,177]);
 assert.equal(compositionCount(23),265n);assert.equal(compositionCount(24),351n);
 const rows=[2,3].map(words=>({words,rankWords:()=>0n}));
 const x=resolvePayloads('a b c d e'.split(' '),rows,t=>({tag:'some',value:t}));
 assert.equal(x.status,'payload-ambiguous');assert.equal(x.distinctPayloads,2);
});
