import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {makeNamedCastSeed,namedCastValidator,displayNamedCast,restoreNamedCast,namedCastDiagnostics,exactNamedReference,namedResources} from '../experiments/mnemonic/named-cast.mjs';
import {compileGenome,syntheticFixtures,validateCandidate} from '../experiments/mnemonic/functional-genome.mjs';
import {verifyConstruction} from '../experiments/mnemonic/functional-certificate.mjs';
const policy=JSON.parse(readFileSync(new URL('../experiments/mnemonic/named-cast-policy-v0.json',import.meta.url)));
test('both named characters and mandatory mutual actions occur in every accepted path',()=>{
 for(const aliases of [true,false]){
  const v=namedCastValidator(policy,{aliases}),c=aliases?'Carlos':'Carlos the bat',s=aliases?'Snail':'Go faster snail';
  const story='Carlos the bat chased moths. Go faster snail carried lanterns. '+c+' greeted snail. '+s+' rescued carlos.';
  assert.ok(v(story));assert.ok(!v(story.replace('greeted snail','greeted carlos')));
  assert.ok(!v(story.replace('Go faster snail carried lanterns. ','')));
  assert.ok(!v(story.slice(0,story.lastIndexOf('. ')+1)));
  assert.deepEqual(namedCastDiagnostics(story,policy,{aliases}),{scenes:4,carlosScenes:2,snailScenes:2,mandatoryCrossCharacterActions:2,distinctActors:2,duplicateClauseFraction:0});
 }
});
test('named display spelling is reversible without changing canonical decoder',()=>{
 const s='Carlos the bat chased moths. Go faster snail carried lanterns.';
 const d=displayNamedCast(s);assert.equal(d,'Carlos the bat chased moths. Go-faster Snail carried lanterns.');
 assert.equal(restoreNamedCast(d),s);assert.equal(restoreNamedCast(s),null);
 assert.equal(restoreNamedCast(d.replace('Go-faster','Go--faster')),null);
});
test('authored named-cast exact-length construction certifies and roundtrips all widths',()=>{
 const g=makeNamedCastSeed(policy),c=compileGenome(g),cert=verifyConstruction(g);
 assert.equal(cert.status,'construction-verified',JSON.stringify(cert));
 assert.equal(cert.checksumBits,32);assert.ok(exactNamedReference(g,policy));
 for(const x of syntheticFixtures(0)){
  const t=c.run('encode',[x]).value;assert.equal(t.tag,'some');
  assert.ok(namedCastValidator(policy)(t.value));assert.equal(restoreNamedCast(displayNamedCast(t.value)),t.value);
  assert.deepEqual(c.run('decode',[t.value]).value,{tag:'some',value:x});
  assert.equal(c.run('decode',[displayNamedCast(t.value)]).value.tag,'none');
 }
});

test('compound action scenes retain introductions, mutual actions and alternating actors',()=>{
 const options={aliases:true,compound:true},v=namedCastValidator(policy,options);
 const prefix='Carlos the bat chased moths. Go faster snail carried lanterns. Carlos greeted snail. Snail rescued carlos. ';
 const tail='Carlos chased moths and carried lanterns. Snail tasted apples and played drums.';
 assert.ok(v(prefix+tail));assert.ok(!v(prefix+tail.replace(' and carried lanterns','')));
 assert.ok(!v(prefix+tail.replace('Snail tasted','Carlos tasted')));
 assert.ok(!v(prefix+tail.replace('and played drums','and tasted drums')));
 for(const aliases of [true,false]){
  const o={aliases,compound:true},g=makeNamedCastSeed(policy,o),c=compileGenome(g),cert=verifyConstruction(g);
  assert.equal(cert.status,'construction-verified',JSON.stringify(cert));assert.equal(cert.checksumBits,32);
  assert.ok(exactNamedReference(g,policy,o));
  for(const x of syntheticFixtures(0)){
   const s=c.run('encode',[x]).value;assert.equal(s.tag,'some');
   assert.ok(namedCastValidator(policy,o)(s.value));
   assert.deepEqual(c.run('decode',[s.value]).value,{tag:'some',value:x});
   assert.equal(restoreNamedCast(displayNamedCast(s.value)),s.value);
  }
 }
});

test('reciprocal opening combines full introductions and interactions without changing legacy grammar',()=>{
 const story='Carlos the bat greeted snail. Go faster snail rescued carlos. Carlos chased moths. Snail carried lanterns.';
 const v=namedCastValidator(policy,{reciprocalOpening:true});
 assert.ok(v(story));assert.ok(!namedCastValidator(policy)(story));
 assert.ok(!v(story.replace('greeted snail','greeted carlos')));
 assert.ok(!v(story.replace('Go faster snail','Snail')));
 assert.ok(!v(story.replace('Snail carried','Carlos carried')));
 assert.ok(!v(story.slice(0,story.lastIndexOf('. ')+1)));
 for(const aliases of [true,false])for(const compound of [false,true]){
  const o={aliases,compound,reciprocalOpening:true},g=makeNamedCastSeed(policy,o),c=compileGenome(g),cert=verifyConstruction(g);
  assert.equal(cert.status,'construction-verified',JSON.stringify(cert));assert.equal(cert.checksumBits,32);
  assert.ok(exactNamedReference(g,policy,o));assert.ok(!exactNamedReference(g,policy,{aliases,compound}));
  for(const x of syntheticFixtures(0)){
   const s=c.run('encode',[x]).value;assert.equal(s.tag,'some');
   assert.ok(namedCastValidator(policy,o)(s.value));
   assert.deepEqual(c.run('decode',[s.value]).value,{tag:'some',value:x});
   assert.equal(restoreNamedCast(displayNamedCast(s.value)),s.value);
  }
 }
});

test('shared verb coordinates two objects from the same authored group',()=>{
 const options={sharedObjects:true,reciprocalOpening:true};
 const v=namedCastValidator(policy,options);
 const story='Carlos the bat greeted snail. Go faster snail rescued carlos. Carlos chased moths and butterflies. Snail carried golden lanterns and clocks.';
 assert.ok(v(story));assert.ok(!v(story.replace('and butterflies','and lanterns')));
 assert.ok(!v(story.replace(' and butterflies','')));
 assert.ok(!v(story.replace('and clocks','and chased moths')));
 assert.throws(()=>namedResources(policy,{sharedObjects:true,compound:true}));
 for(const aliases of [true,false])for(const reciprocalOpening of [true,false]){
  const o={aliases,reciprocalOpening,sharedObjects:true},g=makeNamedCastSeed(policy,o),c=compileGenome(g),cert=verifyConstruction(g);
  assert.equal(cert.status,'construction-verified',JSON.stringify(cert));assert.equal(cert.checksumBits,32);
  assert.ok(exactNamedReference(g,policy,o));
  for(const x of syntheticFixtures(0)){
   const s=c.run('encode',[x]).value;assert.equal(s.tag,'some');
   assert.ok(namedCastValidator(policy,o)(s.value));
   assert.deepEqual(c.run('decode',[s.value]).value,{tag:'some',value:x});
   assert.equal(restoreNamedCast(displayNamedCast(s.value)),s.value);
  }
 }
});

test('flexible arity accepts one or two actions or objects without ambiguous rank',()=>{
 const opening='Carlos the bat greeted snail. Go faster snail rescued carlos. ';
 for(const sharedObjects of [true,false]){
  const o={reciprocalOpening:true,sharedObjects,compound:!sharedObjects,flexible:true};
  const v=namedCastValidator(policy,o);
  const single='Carlos chased moths. Snail carried lanterns.';
  const mixed=sharedObjects?'Carlos chased moths and butterflies. Snail carried lanterns.':'Carlos chased moths and carried lanterns. Snail carried lanterns.';
  assert.ok(v(opening+single));assert.ok(v(opening+mixed));
  assert.ok(!v(opening+mixed.replace('Snail carried','Carlos carried')));
  assert.ok(!v(opening+mixed.replace('and ','and and ')));
  assert.ok(!namedCastValidator(policy,{...o,flexible:false})(opening+single));
  for(const aliases of [true,false]){
   const opts={...o,aliases},g=makeNamedCastSeed(policy,opts),c=compileGenome(g),cert=verifyConstruction(g);
   assert.equal(cert.status,'construction-verified',JSON.stringify(cert));assert.equal(cert.checksumBits,32);
   assert.ok(exactNamedReference(g,policy,opts));
   for(const x of syntheticFixtures(0)){
    const s=c.run('encode',[x]).value;assert.equal(s.tag,'some');
    assert.ok(namedCastValidator(policy,opts)(s.value));
    assert.deepEqual(c.run('decode',[s.value]).value,{tag:'some',value:x});
    assert.equal(restoreNamedCast(displayNamedCast(s.value)),s.value);
   }
  }
 }
 assert.throws(()=>namedResources(policy,{flexible:true}));
});

test('adaptive ordering encodes both actors in each pair without a fixed first actor',()=>{
 const opening='Carlos the bat greeted snail. Go faster snail rescued carlos. ';
 const a='Carlos chased moths. Snail carried lanterns.';
 const b='Snail carried lanterns. Carlos chased moths.';
 const o={reciprocalOpening:true,adaptiveOrder:true};
 const v=namedCastValidator(policy,o);
 assert.ok(v(opening+a));assert.ok(v(opening+b));assert.ok(v(opening+a+' '+b));
 assert.ok(!v(opening+b.replace('Carlos chased','Snail chased')));
 assert.ok(!v(opening+'Snail carried lanterns.'));
 assert.ok(!namedCastValidator(policy,{reciprocalOpening:true})(opening+b));
 assert.throws(()=>namedResources(policy,{adaptiveOrder:true}));
 for(const aliases of [true,false])for(const compound of [true,false]){
  const opts={...o,aliases,compound,flexible:compound};
  const g=makeNamedCastSeed(policy,opts),c=compileGenome(g),cert=verifyConstruction(g);
  assert.equal(cert.status,'construction-verified',JSON.stringify(cert));assert.equal(cert.checksumBits,32);
  assert.ok(exactNamedReference(g,policy,opts));
  for(const x of syntheticFixtures(0)){
   const s=c.run('encode',[x]).value;assert.equal(s.tag,'some');
   assert.ok(namedCastValidator(policy,opts)(s.value));
   assert.deepEqual(c.run('decode',[s.value]).value,{tag:'some',value:x});
   assert.equal(restoreNamedCast(displayNamedCast(s.value)),s.value);
  }
 }
});

test('balanced quartets admit exactly the six subject orders and reject partial blocks',()=>{
 const o={reciprocalOpening:true,adaptiveOrder:true,balancedQuartets:true},v=namedCastValidator(policy,o);
 const opening='Carlos the bat greeted snail. Go faster snail rescued carlos. ';
 const a='Carlos chased moths.',b='Snail carried lanterns.';
 const accepted=['aabb','abab','abba','baab','baba','bbaa'];
 for(let n=0;n<16;n++){
  const pattern=n.toString(2).padStart(4,'0').replaceAll('0','a').replaceAll('1','b');
  const tail=[...pattern].map(x=>x==='a'?a:b).join(' ');
  assert.equal(v(opening+tail),accepted.includes(pattern),pattern);
 }
 assert.ok(!v(opening+a+' '+b));assert.ok(v(opening+a+' '+a+' '+b+' '+b+' '+b+' '+b+' '+a+' '+a));
 assert.throws(()=>namedResources(policy,{reciprocalOpening:true,balancedQuartets:true}));
 for(const aliases of [true,false])for(const compound of [true,false]){
  const opts={...o,aliases,compound,flexible:compound};
  const g=makeNamedCastSeed(policy,opts),c=compileGenome(g),cert=verifyConstruction(g);
  assert.equal(cert.status,'construction-verified',JSON.stringify(cert));assert.equal(cert.checksumBits,32);
  assert.ok(exactNamedReference(g,policy,opts));
  for(const x of syntheticFixtures(0)){
   const s=c.run('encode',[x]).value;assert.equal(s.tag,'some');
   assert.ok(namedCastValidator(policy,opts)(s.value));
   assert.deepEqual(c.run('decode',[s.value]).value,{tag:'some',value:x});
   assert.equal(restoreNamedCast(displayNamedCast(s.value)),s.value);
  }
 }
});

test('bounded imbalance accepts exactly balanced walks with prefix difference at most two',()=>{
 const o={reciprocalOpening:true,adaptiveOrder:true,boundedImbalance:true},v=namedCastValidator(policy,o);
 const opening='Carlos the bat greeted snail. Go faster snail rescued carlos. ';
 const a='Carlos chased moths.',b='Snail carried lanterns.';
 for(let len=1;len<=8;len++)for(let n=0;n<2**len;n++){
  const pattern=n.toString(2).padStart(len,'0');let d=0,valid=true;
  for(const ch of pattern){d+=ch==='0'?1:-1;if(Math.abs(d)>2)valid=false;}
  const tail=[...pattern].map(x=>x==='0'?a:b).join(' ');
  assert.equal(v(opening+tail),valid&&d===0,pattern);
 }
 assert.throws(()=>namedResources(policy,{...o,balancedQuartets:true}));
 assert.throws(()=>namedResources(policy,{reciprocalOpening:true,boundedImbalance:true}));
 for(const aliases of [true,false])for(const compound of [true,false]){
  const opts={...o,aliases,compound,flexible:compound};
  const g=makeNamedCastSeed(policy,opts),c=compileGenome(g),cert=verifyConstruction(g);
  assert.equal(cert.status,'construction-verified',JSON.stringify(cert));assert.equal(cert.checksumBits,32);
  assert.ok(exactNamedReference(g,policy,opts));
  for(const x of syntheticFixtures(0)){
   const s=c.run('encode',[x]).value;assert.equal(s.tag,'some');
   assert.ok(namedCastValidator(policy,opts)(s.value));
   assert.deepEqual(c.run('decode',[s.value]).value,{tag:'some',value:x});
   assert.equal(restoreNamedCast(displayNamedCast(s.value)),s.value);
  }
 }
});

test('encoded connectives permit and or then while retaining deterministic reference grammar',()=>{
 const o={reciprocalOpening:true,compound:true,flexible:true,adaptiveOrder:true,connectives:true};
 const opening='Carlos the bat greeted snail. Go faster snail rescued carlos. ';
 const tail='Carlos chased moths then carried lanterns. Snail tasted apples.';
 const v=namedCastValidator(policy,o);
 assert.ok(v(opening+tail));assert.ok(v(opening+tail.replace(' then ',' and ')));
 assert.ok(!v(opening+tail.replace(' then ',' because ')));
 assert.ok(!namedCastValidator(policy,{...o,connectives:false})(opening+tail));
 assert.throws(()=>namedResources(policy,{connectives:true}));
 for(const aliases of [true,false])for(const boundedImbalance of [true,false]){
  const opts={...o,aliases,boundedImbalance};
  const g=makeNamedCastSeed(policy,opts),c=compileGenome(g),cert=verifyConstruction(g);
  assert.equal(cert.status,'construction-verified',JSON.stringify(cert));assert.equal(cert.checksumBits,32);
  assert.ok(exactNamedReference(g,policy,opts));
  for(const x of syntheticFixtures(0)){
   const s=c.run('encode',[x]).value;assert.equal(s.tag,'some');
   assert.ok(namedCastValidator(policy,opts)(s.value));
   assert.deepEqual(c.run('decode',[s.value]).value,{tag:'some',value:x});
   assert.equal(restoreNamedCast(displayNamedCast(s.value)),s.value);
  }
 }
});

test('flexible triple action grammar admits one through three complete actions only',()=>{
 const o={reciprocalOpening:true,compound:true,flexible:true,adaptiveOrder:true,connectives:true,tripleActions:true};
 const opening='Carlos the bat greeted snail. Go faster snail rescued carlos. ';
 const a='Carlos chased moths',b='Snail tasted apples.';
 const v=namedCastValidator(policy,o);
 for(const tail of ['', ' and carried lanterns',' and carried lanterns then played drums'])assert.ok(v(opening+a+tail+'. '+b));
 assert.ok(!v(opening+a+' and carried lanterns then played drums and tasted apples. '+b));
 assert.ok(!v(opening+a+' and carried lanterns then played. '+b));
 assert.ok(!namedCastValidator(policy,{...o,tripleActions:false})(opening+a+' and carried lanterns then played drums. '+b));
 assert.throws(()=>namedResources(policy,{tripleActions:true}));
 for(const aliases of [true,false])for(const boundedImbalance of [true,false]){
  const opts={...o,aliases,boundedImbalance};
  const g=makeNamedCastSeed(policy,opts),c=compileGenome(g),cert=verifyConstruction(g);
  assert.equal(cert.status,'construction-verified',JSON.stringify(cert));assert.equal(cert.checksumBits,32);
  assert.ok(exactNamedReference(g,policy,opts));
  for(const x of syntheticFixtures(0)){
   const s=c.run('encode',[x]).value;assert.equal(s.tag,'some');
   assert.ok(namedCastValidator(policy,opts)(s.value));
   assert.deepEqual(c.run('decode',[s.value]).value,{tag:'some',value:x});
   assert.equal(restoreNamedCast(displayNamedCast(s.value)),s.value);
  }
 }
});
