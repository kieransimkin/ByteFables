// Reconstruct only the frozen, public synthetic fixed-fitness panel.
import assert from 'node:assert/strict';
import {readFileSync,writeFileSync} from 'node:fs';
import {join} from 'node:path';
import {createHash} from 'node:crypto';
import {compileGenome} from './functional-genome.mjs';
import {verifyConstruction} from './functional-certificate.mjs';
import {panelFixtures} from './fixed-fitness-panel.mjs';
const sha=b=>createHash('sha256').update(b).digest('hex');
const checked=(path,digest)=>{
 const raw=readFileSync(path);assert.equal(sha(raw),digest,'Pinned input: '+path);
 return JSON.parse(raw);
};
export function reconstruct(frozen,extended,original){
 const ledger=JSON.parse(readFileSync(new URL('../../docs/research-paper/matched-fitness-extended-results-v1.json',import.meta.url)));
 const historical=JSON.parse(readFileSync(new URL('../../docs/research-paper/fixed-fitness-panel-results-v1.json',import.meta.url)));
 const report=checked(join(original,'report.json'),historical.source.reportSha256);
 const lock=checked(join(original,'panel-lock.json'),historical.source.lockSha256);
 assert.deepEqual(report.lock,lock);
 const fixtures=panelFixtures();assert.equal(sha(JSON.stringify(fixtures)),historical.source.fixtureDigest);
 assert.equal(lock.fixtureDigest,historical.source.fixtureDigest);
 assert.equal(fixtures.length,64);
 const panel=[
 {id:ledger.compactId,family:'NubFable',role:'Compact23',genome:checked(join(frozen,'minimized-mixed.genome.json'),ledger.source.frozenFileSha256['minimized-mixed.genome.json'])},
 {id:ledger.controlId,family:'NubFable',role:'Control24',genome:checked(join(frozen,'baseline.genome.json'),ledger.source.frozenFileSha256['baseline.genome.json'])},
 ...ledger.candidates.map(r=>({id:r.id,family:'GlimmerFable',role:'extended-finalist',genome:checked(join(extended,'fitness-results',r.id+'.genome.json'),r.fileSha256)}))
 ];
 assert.equal(panel.length,10);
 assert.deepEqual(panel.map(({id,family,role})=>({id,family,role})),lock.models);
 assert.deepEqual(report.models.map(r=>r.id),panel.map(r=>r.id));
 const rows=[];
 for(const p of panel){
  const model=compileGenome(p.genome),cert=verifyConstruction(p.genome);
  assert.equal(model.id,p.id);assert.equal(cert.status,'construction-verified');assert.equal(cert.checksumBits,32);
  const old=report.models.find(r=>r.id===p.id);
  assert.deepEqual(cert.sizes.map(({size,maxWords})=>({size,maxWords})),old.bounds);
  assert.equal(old.scores.length,64);
  for(const {bytes,index,payload} of fixtures){
   const fixture=bytes+':'+index;
   const encoded=model.run('encode',[payload]).value;
   assert.equal(encoded.tag,'some');
   const decoded=model.run('decode',[encoded.value]).value;
   assert.equal(decoded.tag,'some');assert.equal(decoded.value,payload);
   const text=encoded.value,words=text.trim().split(/\s+/).length;
   const previous=old.scores.find(r=>r.fixture===fixture);
   assert.ok(previous);assert.equal(previous.bytes,bytes);assert.equal(previous.words,words);
   assert.ok(words<=cert.sizes.find(r=>r.size===bytes).maxWords);
   rows.push({genomeId:p.id,family:p.family,role:p.role,fixture,bytes,index,words,text,textSha256:sha(text),
    historicalProxies:Object.fromEntries(['coherent','recallDistinctiveness','semanticDistinctiveness'].map(k=>[k,previous[k]]))});
  }
 }
 assert.equal(rows.length,640);assert.equal(new Set(rows.map(r=>r.genomeId+'/'+r.fixture)).size,640);
 return {schema:'BFL-syntaxfable-codec-panel/1',source:{reportSha256:historical.source.reportSha256,lockSha256:historical.source.lockSha256,fixtureDigest:historical.source.fixtureDigest},models:lock.models,rows,
 limitations:'Public synthetic payloads only. Exact roundtrip, frozen genome and historical word count verified; no new human judgments or claim of historical text hash replay.'};
}
const [frozen,extended,original,out]=process.argv.slice(2);
if(!frozen||!extended||!original||!out)throw Error('Usage: export-syntaxfable-codec-panel.mjs FROZEN EXTENDED ORIGINAL OUT');
writeFileSync(out,JSON.stringify(reconstruct(frozen,extended,original),null,2)+'\n',{flag:'wx'});
