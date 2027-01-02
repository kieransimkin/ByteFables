import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';

const root=new URL('../experiments/mnemonic/',import.meta.url);
const corpus=JSON.parse(readFileSync(new URL('bass-ben-terminology-v1.json',root),'utf8'));
const inventory=JSON.parse(readFileSync(new URL('bass-ben-universe-inventory-v2.json',root),'utf8'));

test('artist-owned Bass Ben terminology corpus has stable provenance and typed pools',()=>{
 assert.equal(corpus.schema,'BFL-bass-ben-terminology/1');
 assert.equal(corpus.status,'artist-dossier-indexed-pending-lexical-and-contextual-review');
 assert.equal(corpus.provenance.sourceType,'user-supplied artist-owned creative dossier');
 assert.equal(corpus.provenance.sha256,'d2b519a56719f2f3d4faaadb779cabe3e29c7d18f3f21532a337b10095974eed');
 assert.equal(corpus.terminology.length,45);
 const terms=new Set(corpus.terminology.map(x=>x.term));
 for(const term of ['Call-and-response','Kandi trading','Family-safe rave','Kitchen rave'])assert.ok(terms.has(term));
 assert.equal(new Set(corpus.terminology.map(x=>x.id)).size,corpus.terminology.length);
 assert.ok(corpus.terminology.every(x=>x.term&&x.category&&x.meaning&&x.bassBenLink));
 assert.ok(corpus.terminology.every(x=>x.lexicalStatus==='pending'));
 assert.equal(corpus.characterWordplay.length,10);
 assert.equal(new Set(corpus.characterWordplay.map(x=>x.id)).size,10);
 assert.equal(corpus.pronunciations.length,4);
 assert.ok(corpus.actionMotifs.sourceAttested.length>=15);
 assert.ok(corpus.sceneAndObjectMotifs.settingsOrSceneLeads.length>=8);
 assert.ok(corpus.sceneAndObjectMotifs.propsAndVisualMotifs.length>=12);
});

test('creator-confirmed pronunciations and character-name wordplay are preserved',()=>{
 const pronunciations=Object.fromEntries(corpus.pronunciations.map(x=>[x.term,x.cue]));
 assert.equal(pronunciations.Kandi,'Pronounced like candy.');
 assert.equal(pronunciations.Ginge,'Pronounced gin-j, with a soft j.');
 assert.equal(pronunciations.Wob,'Pronounced as spelled.');
 assert.equal(pronunciations.Flava,'Pronounced like British non-rhotic flavour; the final R is almost silent.');
 const amen=corpus.characterWordplay.find(x=>x.name==='The Amen Snake');
 const wob=corpus.characterWordplay.find(x=>x.name==='Wob Wob the Robot');
 const flava=corpus.characterWordplay.find(x=>x.name==='Flava Fish');
 assert.match(amen.wordplay,/creator-confirmed play on the Amen Break/i);
 assert.match(wob.wordplay,/Robby the Robot.*wob\/moving bass.*Hoover synth/s);
 assert.match(flava.wordplay,/No direct naming inspiration from Flava D is established/);
 const granny=corpus.characterWordplay.find(x=>x.name==='Granny Boom');
 assert.equal(granny.sourceVariant,'An older source heading says Grammy Boom; current site and media pack consistently use Granny Boom.');
});

test('official crew, song guest and creator-established character are not conflated',()=>{
 const official=corpus.characterWordplay.filter(x=>x.canonStatus==='official-website-character');
 const guest=corpus.characterWordplay.filter(x=>x.canonStatus==='song-established-guest');
 const creator=corpus.characterWordplay.filter(x=>x.canonStatus==='creator-established-character');
 assert.equal(official.length,8);
 assert.deepEqual(guest.map(x=>x.name),['Carlos the Bat']);
 assert.deepEqual(creator.map(x=>x.name),['Go-Faster Snail']);
 assert.match(creator[0].storyFunction,/No official appearance, backstory or signature accessory is established/);
 assert.ok(corpus.sourceBoundaries.some(x=>x.includes('Carlos is the song character')));
 assert.ok(corpus.sourceBoundaries.some(x=>x.includes('Go-Faster Snail')));
});

test('genre distinctions, ambiguity clusters and private-source boundaries remain explicit',()=>{
 assert.ok(corpus.genreRelations.distinctInterconnected.includes('jungle'));
 assert.ok(corpus.genreRelations.distinctInterconnected.includes('drum & bass'));
 assert.ok(corpus.genreRelations.distinctInterconnected.includes('UK garage'));
 assert.ok(corpus.genreRelations.distinctInterconnected.includes('bassline'));
 assert.ok(corpus.genreRelations.distinctInterconnected.includes('dubstep'));
 assert.match(corpus.genreRelations.explicitCaution,/distinct and interconnected, not interchangeable/i);
 const rewind=corpus.lexicalAndSemanticClusters.find(x=>x.terms.includes('rewind'));
 assert.match(rewind.policy,/do not inflate choice count/i);
 const wob=corpus.lexicalAndSemanticClusters.find(x=>x.terms.includes('wob'));
 assert.match(wob.policy,/near-spelling checks/i);
 const vip=corpus.terminology.find(x=>x.id==='vip');
 assert.match(vip.meaning,/Variation In Production/i);
 assert.match(vip.confusability,/Very Important Person/i);
 assert.ok(corpus.provenance.privacy.includes('public-use review'));
 assert.ok(corpus.sourceBoundaries.some(x=>x.includes('Flava D is a cultural comparison only')));
});

test('universe inventory links the new terminology corpus without changing its core roster',()=>{
 assert.equal(inventory.terminologyCorpus,'experiments/mnemonic/bass-ben-terminology-v1.json');
 assert.equal(inventory.characters.length,10);
 assert.equal(inventory.settings.length,8);
 assert.equal(inventory.provenance.creatorDossier.sha256,corpus.provenance.sha256);
});
