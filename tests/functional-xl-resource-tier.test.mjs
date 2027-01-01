import test from 'node:test';
import assert from 'node:assert/strict';
import {compileGenome,LARGE_SCHEMA,XL_SCHEMA,LARGE_RESOURCE_LIMITS,XL_RESOURCE_LIMITS,EXPANDED_RESOURCE_LIMITS} from '../experiments/mnemonic/functional-genome.mjs';
import {makeSeed} from '../experiments/mnemonic/functional-seeds.mjs';
import {makeFixedSeed} from '../experiments/mnemonic/functional-founders.mjs';
import {verifyConstruction} from '../experiments/mnemonic/functional-certificate.mjs';
import {createStatefulWordLayout} from '../experiments/mnemonic/stateful-word-layout.mjs';
const token=(prefix,n)=>prefix+String.fromCharCode(97+Math.floor(n/26**3)%26,97+Math.floor(n/26**2)%26,97+Math.floor(n/26)%26,97+n%26);
function fixture(roots,heads){
 const suffix=Array.from({length:heads},(_,i)=>token('w',i)),nodes={r:{accept:false,edges:[]},e:{accept:true,edges:[]}};
 for(let i=0;i<roots;i++){
  const to='s'+i;nodes.r.edges.push({words:[token('r',i)],to});
  nodes[to]={accept:false,edges:[{words:suffix,to:'e'}]};
 }
 return {sentences:[{id:'pair',graph:{start:'r',nodes}}],stories:[{id:'story',states:[{accept:true,edges:[{grammar:'pair',to:0,maxWords:2}]}]}]};
}
test('existing resource ceilings stay fixed and XL is independently bounded',()=>{
 assert.deepEqual(EXPANDED_RESOURCE_LIMITS,{jsonChars:8000000,tokenOccurrences:500000});
 assert.deepEqual(LARGE_RESOURCE_LIMITS,{jsonChars:32000000,tokenOccurrences:2000000});
 assert.deepEqual(XL_RESOURCE_LIMITS,{jsonChars:64000000,tokenOccurrences:4000000});
 assert.ok(Object.isFrozen(XL_RESOURCE_LIMITS));
});
test('new tier accepts a language above the original token ceiling without relaxing its predecessor',()=>{
 const resources=fixture(51,40000),source={...makeSeed(),schema:LARGE_SCHEMA,resources};
 assert.throws(()=>compileGenome(source),/token occurrence budget exceeded/);
 const xl=compileGenome({...source,schema:XL_SCHEMA});
 assert.equal(xl.exactBounds('story',2n).capacity,2040000n);
});
test('XL rejects a language exceeding its own token ceiling',()=>{
 const source={...makeSeed(),schema:XL_SCHEMA,resources:fixture(100,40000)};
 assert.throws(()=>compileGenome(source),/token occurrence budget exceeded/);
});
test('XL exact construction and punctuation-free recovery with distinct immutable identity',()=>{
 const resources=fixture(32,512),base=makeSeed();
 const build=schema=>makeFixedSeed({source:{...base,schema,resources},checkBytes:2,placement:'prefix',multiplier:17,spread:true,literalCapacity:true});
 const old=build(LARGE_SCHEMA),xl=build(XL_SCHEMA),a=compileGenome(old),b=compileGenome(xl);
 assert.notEqual(a.id,b.id);assert.equal(compileGenome(old).id,a.id);
 assert.deepEqual(old.resources,xl.resources);assert.deepEqual(old.program,xl.program);
 const cert=verifyConstruction(xl);assert.equal(cert.status,'construction-verified');assert.equal(cert.checksumBits,16);
 const payload='ab'.repeat(32),encoded=b.run('encode',[payload]).value;
 assert.equal(encoded.tag,'some');assert.deepEqual(b.run('decode',[encoded.value]).value,{tag:'some',value:payload});
 assert.deepEqual(createStatefulWordLayout(xl).decode(encoded.value.replaceAll('.','')),{tag:'some',value:payload});
 assert.throws(()=>compileGenome({...xl,schema:'BFL/0-unbounded'}),/Unknown genome version/);
});
