// Independently replay the published panel summary from the pinned artifact.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {join} from 'node:path';
import {pairedSummary} from './fixed-fitness-panel.mjs';
const hash=x=>createHash('sha256').update(x).digest('hex');
const ledger=JSON.parse(readFileSync(new URL('../../docs/research-paper/weighted-fixed-panel-results-v1.json',import.meta.url)));
const dir=process.argv[2];assert.ok(dir);
const read=(file,digest)=>{const raw=readFileSync(join(dir,file));assert.equal(hash(raw),digest);return JSON.parse(raw);};
const report=read('report.json',ledger.source.reportSha256),lock=read('panel-lock.json',ledger.source.lockSha256);
assert.deepEqual(report.lock,lock);assert.equal(report.schema,'BFL-weighted-fixed-fitness-panel/1');
assert.equal(lock.ledgerSha256,ledger.source.sourceLedgerSha256);assert.equal(lock.sourceReportSha256,ledger.source.sourceReportSha256);
const fixtures=[32,33].flatMap(bytes=>Array.from({length:64},(_,index)=>{const d='BFL-glimmerfable-weighted-fixed-panel/1:'+bytes+':'+index;return {bytes,index,payload:(hash(d)+hash(d+':extra')).slice(0,bytes*2)};}));
assert.equal(hash(JSON.stringify(fixtures)),ledger.source.fixtureDigest);assert.equal(lock.fixtureDigest,ledger.source.fixtureDigest);
assert.equal(report.models.length,13);assert.equal(lock.models.length,13);
for(const [i,m] of report.models.entries()){
 const expected=ledger.models[i];assert.equal(m.id,expected.id);assert.equal(m.role,expected.role);
 assert.deepEqual({id:m.id,family:m.family,role:m.role},lock.models[i]);
 assert.equal(m.checksumBits,32);assert.deepEqual(m.validation,ledger.config.validationPerModel);assert.equal(m.scores.length,128);
 for(const [j,row] of m.scores.entries()){const f=fixtures[j];assert.equal(row.bytes,f.bytes);assert.equal(row.fixture,f.bytes+':'+f.index);assert.ok(row.words<=m.bounds.find(b=>b.size===f.bytes).maxWords);}
 for(const [ref,key] of [[0,'vsCompact23'],[1,'vsControl24']]){
  const replay=pairedSummary(report.models[ref].scores,m.scores);assert.deepEqual(replay,m[key]);
  if(ref===0)for(const [w,b] of [32,33].entries())for(const [k,metric] of ledger.columns.entries())assert.ok(Math.abs(replay[b][metric].meanDelta-expected.delta[w][k])<1e-12);
 }
}
console.log('Verified all 13 models, 1664 observations, both baseline comparisons, and ledger deltas.');
