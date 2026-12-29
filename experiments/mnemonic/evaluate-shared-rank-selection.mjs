import assert from 'node:assert/strict';
import {readFileSync,writeFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {join} from 'node:path';
import {config} from './panel-retention.mjs';
import {lockChoices,evaluate} from './shared-rank-selection.mjs';
const [stage,source,assessment,audit,expected,lockPath,out]=process.argv.slice(2);
assert.ok(['lock','evaluate'].includes(stage)&&source&&assessment&&audit&&/^[a-f0-9]{64}$/.test(expected??'')&&lockPath);
const hash=x=>createHash('sha256').update(x).digest('hex');
const receipt=JSON.parse(readFileSync(new URL('../../docs/research-paper/panel-retention-results-v1.json',import.meta.url)));
const originalRaw=readFileSync(join(source,'report.json'));assert.equal(hash(originalRaw),receipt.source.reportSha256);
const original=JSON.parse(originalRaw);
const raw=readFileSync(join(assessment,'report.json'));assert.equal(hash(raw),expected);
const report=JSON.parse(raw),verified=JSON.parse(readFileSync(audit));
assert.equal(report.schema,'BFL-shared-rank-fitness/1');assert.equal(report.sourceReportSha256,receipt.source.reportSha256);
assert.equal(verified.schema,'BFL-shared-rank-independent-audit/1');assert.equal(verified.reportSha256,expected);assert.equal(verified.sourceReportSha256,receipt.source.reportSha256);
for(const k of ['counts','fixtureSha256','tagSha256','files'])assert.deepEqual(verified[k],report[k]);
assert.equal(report.rows.length,127);
const seeds=config().seeds;
for(const seed of seeds){
 const run=original.runs.find(r=>r.seed===seed),b=readFileSync(join(source,'proposals-'+seed+'.json'));assert.equal(hash(b),run.lockSha256);
 const expected=new Map();for(const p of JSON.parse(b).pool.filter(p=>p.status==='qualified'))if(!expected.has(p.id))expected.set(p.id,p.localGain);
 const rows=report.rows.filter(r=>r.seed===seed);assert.deepEqual(rows.map(r=>r.id),[...expected.keys()]);for(const r of rows)assert.equal(r.localGain,expected.get(r.id));
}
const lock=lockChoices(report.rows,seeds,original.source.referenceId,expected);
if(stage==='lock'){
 writeFileSync(lockPath,JSON.stringify(lock,null,2)+'\n',{flag:'wx'});console.log('Locked choices for '+lock.locks.length+' seeds');
}else{
 assert.ok(out);const b=readFileSync(lockPath);assert.deepEqual(JSON.parse(b),lock);
 const result={...evaluate(report.rows,lock),selectionLockSha256:hash(b)};
 writeFileSync(out,JSON.stringify(result,null,2)+'\n',{flag:'wx'});console.log(JSON.stringify(result.byArm,null,2));
}
