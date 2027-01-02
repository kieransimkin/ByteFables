import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';

const root=new URL('../experiments/mnemonic/',import.meta.url);
const catalogue=JSON.parse(readFileSync(new URL('bass-ben-official-catalogue-v2.json',root),'utf8'));
const motifs=JSON.parse(readFileSync(new URL('bass-ben-catalogue-motif-candidates-v2.json',root),'utf8'));
const inventory=JSON.parse(readFileSync(new URL('bass-ben-universe-inventory-v2.json',root),'utf8'));
const terminology=JSON.parse(readFileSync(new URL('bass-ben-terminology-v1.json',root),'utf8'));

test('current official catalogue snapshot accounts for all linked song-family pages and track rows',()=>{
 assert.equal(catalogue.schema,'BFL-bass-ben-official-catalogue/2');
 assert.equal(catalogue.status,'reviewed-current-public-page-snapshot');
 assert.equal(catalogue.summary.songFamilyPages,15);
 assert.equal(catalogue.summary.nurseryCh00nsPages,11);
 assert.equal(catalogue.summary.winterTunePages,4);
 assert.equal(catalogue.summary.trackEntries,74);
 assert.equal(catalogue.summary.nurseryCh00nsTrackEntries,50);
 assert.equal(catalogue.summary.winterTrackEntries,24);
 assert.equal(catalogue.groups.length,15);
 assert.equal(new Set(catalogue.groups.map(g=>g.id)).size,15);
 assert.equal(new Set(catalogue.groups.map(g=>g.pageUrl)).size,15);
 assert.deepEqual(catalogue.groups.map(g=>g.landingOrder),Array.from({length:15},(_,i)=>i+1));
 assert.deepEqual(catalogue.groups.map(g=>g.trackCount),catalogue.groups.map(g=>g.tracks.length));
 assert.equal(catalogue.groups.reduce((n,g)=>n+g.tracks.length,0),74);
 assert.equal(catalogue.groups.filter(g=>g.category==='nursery-ch00ns').reduce((n,g)=>n+g.tracks.length,0),50);
 assert.equal(catalogue.groups.filter(g=>g.category==='winter-tunes').reduce((n,g)=>n+g.tracks.length,0),24);
 const ids=catalogue.groups.flatMap(g=>g.tracks.map(t=>t.id));
 assert.equal(new Set(ids).size,74);
 for(const g of catalogue.groups){
  assert.ok(g.pageUrl.startsWith('https://kieransimkin.co.uk/bass-ben/'));
  assert.ok(g.pageTitle&&g.landingLabel);
  assert.ok(g.tracks.every(t=>t.title.trim()&&t.id.startsWith(g.id+':')));
 }
 assert.equal(catalogue.provenance.units.includes('not a count of unique compositions'),true);
 assert.equal(catalogue.provenance.scopeLimitations.length,4);
});

test('source motif candidates are versioned, source-linked and deliberately not yet admitted',()=>{
 assert.equal(motifs.schema,'BFL-bass-ben-catalogue-motif-candidates/2');
 assert.equal(motifs.status,'source-attested-candidates-pending-lexical-and-contextual-review');
 assert.equal(motifs.groups.length,15);
 assert.deepEqual(motifs.groups.map(g=>g.page),catalogue.groups.map(g=>g.id));
 for(const g of motifs.groups){
  const source=catalogue.groups.find(x=>x.id===g.page);
  assert.equal(g.sourceUrl,source.pageUrl);
  assert.equal(g.screeningStatus,'pending');
  for(const key of ['subjects','actions','places','guestOrSongLeads']){
   assert.ok(Array.isArray(g[key]));
   assert.ok(g[key].every(x=>typeof x==='string'&&x.trim().length>0));
   assert.equal(new Set(g[key]).size,g[key].length);
  }
 }
 assert.ok(motifs.reviewClusters.length>=6);
 const actions=new Set(motifs.groups.flatMap(g=>g.actions));
 for(const group of motifs.reviewClusters){
  assert.ok(group.tokens.length>=2);
  assert.ok(group.tokens.every(t=>actions.has(t)));
  assert.equal(group.status,'pending-review');
 }
 assert.equal(Object.hasOwn(motifs,'lyrics'),false);
 assert.equal(motifs.provenance.integration.includes('Not admitted'),true);
});

test('v2 universe inventory preserves the ten-character and eight-setting roster without claiming completeness',()=>{
 assert.equal(inventory.schema,'BFL-bass-ben-universe-inventory/2');
 assert.equal(inventory.status,'incomplete-source-inventory');
 assert.equal(inventory.characters.length,10);
 assert.equal(inventory.settings.length,8);
 assert.equal(inventory.priorCatalogueLeads.length,32);
 assert.equal(inventory.currentCatalogueSnapshot.summary.trackEntries,74);
 assert.equal(inventory.currentCatalogueSnapshot.summary.songFamilyPages,15);
 assert.equal(inventory.currentCatalogueSnapshot.path,'experiments/mnemonic/bass-ben-official-catalogue-v2.json');
 assert.equal(inventory.motifCandidatePack,'experiments/mnemonic/bass-ben-catalogue-motif-candidates-v2.json');
 assert.equal(inventory.terminologyCorpus,'experiments/mnemonic/bass-ben-terminology-v1.json');
 assert.equal(terminology.schema,'BFL-bass-ben-terminology/1');
 assert.equal(terminology.terminology.length,45);
 assert.ok(inventory.openGaps.some(x=>x.includes('24/25 words')));
 assert.ok(inventory.openGaps.some(x=>x.includes('21/22-word target')));
});
