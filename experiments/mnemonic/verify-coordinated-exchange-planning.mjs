// Check the exact planned eligible pairs and ordered high-exposure pools against the
// independently computed Python ledger, using the actual production research operator.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {join} from 'node:path';
import {createHash} from 'node:crypto';
import {canonicalJSON} from './functional-ir.mjs';
import {createBatchExchanger} from './coordinated-exchange.mjs';
const [local,qualified]=process.argv.slice(2);assert.ok(local&&qualified);
const root=new URL('../../docs/research-paper/',import.meta.url);
const ledger=JSON.parse(readFileSync(new URL('coordinated-exchange-planning-v1.json',root)));
const qualification=JSON.parse(readFileSync(new URL('native-payload-block-qualification-results-v1.json',root)));
const hash=x=>createHash('sha256').update(x).digest('hex');
function read(p,h){const b=readFileSync(p);assert.equal(hash(b),h,p);return JSON.parse(b);}
const model=qualification.models.find(m=>m.mode==='payload-block-spread');assert.equal(model.id,ledger.referenceId);
read(join(qualified,'report.json'),qualification.source.reportSha256);
read(join(qualified,'lock.json'),qualification.source.lockSha256);
const g=read(join(qualified,model.id+'.genome.json'),model.fileSha256);assert.equal(hash(canonicalJSON(g)),ledger.referenceId);
const old=read(join(local,'fitness-results','report.json'),ledger.source.localReportSha256);
assert.equal(old.source.evidenceSha256.embeddings,ledger.source.embeddingsSha256);
const semantic=read(join(local,'fitness-evidence','semantic-embeddings.json'),ledger.source.embeddingsSha256);
const actual=createBatchExchanger(g,semantic).planning();
assert.equal(actual.eligibleBasePairs,ledger.eligibleBasePairs);
assert.deepEqual(Object.keys(actual.strengths),Object.keys(ledger.strengths));
for(const [k,s] of Object.entries(actual.strengths)){
 const expected=ledger.strengths[k];assert.equal(s.eligiblePairs,expected.eligiblePairs);assert.equal(s.topEight.length,expected.topEight.length);
 for(const [i,row] of s.topEight.entries()){
  const {fullRankExposure:a,...rest}=row,{fullRankExposure:b,...target}=expected.topEight[i];
  assert.deepEqual(rest,target);assert.equal(a.length,2);
  for(let j=0;j<2;j++)assert.ok(Math.abs(a[j]-b[j])<=1e-14*Math.max(a[j],b[j]),'Exposure mismatch');
 }
}
console.log(JSON.stringify(actual,null,2));
console.log('PASS: matched exposure planning and stable edge-pair ordering');
