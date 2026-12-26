import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {compileCastResources,makeCastGenome,castValidator,castDiagnostics,castFrameBounds} from '../experiments/mnemonic/cast-music-codec.mjs';
import {compileGenome,syntheticFixtures} from '../experiments/mnemonic/functional-genome.mjs';
import {verifyConstruction} from '../experiments/mnemonic/functional-certificate.mjs';
const read=name=>JSON.parse(readFileSync(new URL('../experiments/mnemonic/'+name,import.meta.url),'utf8'));
const source=read('cast-music-source-v0.json'),policy=read('cast-scene-policy-v0.json');
test('complete personal title snapshot and all requested cast identities are present',()=>{
 assert.equal(source.songs.filter(s=>s.artist==='Kieran Simkin').length,68);
 assert.equal(source.songs.filter(s=>s.artist==='Kieran Simkin'&&s.status==='site-listed-released').length,50);
 assert.equal(source.songs.filter(s=>s.status==='forthcoming').length,16);
 assert.equal(source.songs.filter(s=>s.status==='site-future-date-passed').length,2);
 assert.equal(source.characters.length,10);
 assert.ok(source.characters.some(c=>c.name==='Carlos the Bat'));
 assert.ok(source.characters.some(c=>c.name==='Go-Faster Snail'));
 assert.throws(()=>compileCastResources({...source,characters:source.characters.slice(1)},policy),/Invalid cast|Required cast/);
});
test('released-only and future-inclusive ablation has auditable motif membership',()=>{
 const a=compileCastResources(source,policy,{includeFuture:false}),b=compileCastResources(source,policy,{includeFuture:true});
 assert.equal(a.provenance.futureSongs,0);assert.equal(b.provenance.futureSongs,18);
 assert.ok(b.provenance.motifEvidence.length>a.provenance.motifEvidence.length);
 assert.ok(b.provenance.motifEvidence.some(m=>m.sources.some(s=>s.title==='Kintsugi'&&s.basis==='lyrics')));
 assert.ok(!a.provenance.motifEvidence.some(m=>m.sources.some(s=>s.title==='Kintsugi')));
 assert.ok(b.provenance.motifEvidence.some(m=>m.sources.some(s=>s.artist==='Bass Ben & Friends'&&s.basis==='lyrics')));
});
test('exact full-cast language guarantees ten named character scenes and reversibility',()=>{
 const options={includeFuture:true,ensemble:'full-cast'},r=makeCastGenome(source,policy,options);
 const cert=verifyConstruction(r.genome),bounds=castFrameBounds(r.resources);
 assert.equal(cert.status,'construction-verified',JSON.stringify(cert));
 assert.equal(cert.checksumBits,32);
 assert.deepEqual(cert.sizes.map(s=>s.maxWords),bounds.map(s=>s.maxWords));
 const c=compileGenome(r.genome),accept=castValidator(r.resources,source,options);
 for(const x of syntheticFixtures(0).filter(x=>x.length===64)){
  const t=c.run('encode',[x]).value;assert.equal(t.tag,'some');
  assert.ok(accept(t.value));const d=castDiagnostics(t.value,source);
  assert.equal(d.allCast,true);assert.equal(d.characters[0],'carlos-the-bat');assert.equal(d.characters[1],'go-faster-snail');
  assert.deepEqual(c.run('decode',[t.value]).value,{tag:'some',value:x});
  const lines=t.value.slice(0,-1).split('. ');[lines[0],lines[1]]=[lines[1],lines[0]];
  assert.equal(accept(lines.join('. ')+'.'),false);
  assert.equal(c.run('decode',[lines.join('. ')+'.']).value.tag,'none');
 }
});
test('free cast validator recognizes an actual Carlos scene without requiring others',()=>{
 const r=compileCastResources(source,policy,{ensemble:'free'});
 const check=castValidator(r.resources,source,{ensemble:'free'});
 assert.ok(check('Carlos the bat nibbled juicy mangoes.'));
 assert.ok(!check('Carlos the bat nibbled juicy telephones.'));
 assert.ok(check('Go faster snail outran tiny bicycles.'));
 assert.ok(!check('Go-faster snail outran tiny bicycles.'));
});
