import assert from 'node:assert/strict';
import {readFileSync,writeFileSync} from 'node:fs';
import {join} from 'node:path';
import {createHash} from 'node:crypto';
import {diagnostic} from './panel-transfer-diagnostic.mjs';
const [dir,out]=process.argv.slice(2);assert.ok(dir&&out,'Usage: analyse-panel-transfer.mjs ARTIFACT OUTPUT');
const root=new URL('../../docs/research-paper/',import.meta.url),source=JSON.parse(readFileSync(new URL('panel-retention-results-v1.json',root)));
const hash=x=>createHash('sha256').update(x).digest('hex'),raw=readFileSync(join(dir,'report.json'));assert.equal(hash(raw),source.source.reportSha256);
const report=JSON.parse(raw),locks=new Map();
for(const run of report.runs){const b=readFileSync(join(dir,'proposals-'+run.seed+'.json'));assert.equal(hash(b),run.lockSha256);locks.set(run.seed,JSON.parse(b));}
const result=diagnostic(report.runs,locks,hash(raw));
const published=JSON.parse(readFileSync(new URL('panel-transfer-diagnostic-v1.json',root)));
function compare(a,b){
 if(typeof a==='number'){assert.ok(typeof b==='number'&&Number.isFinite(b)&&Math.abs(a-b)<1e-12);return;}
 if(a===null||typeof a!=='object'){assert.equal(a,b);return;}
 assert.ok(b&&typeof b==='object');assert.deepEqual(Object.keys(a),Object.keys(b));for(const k of Object.keys(a))compare(a[k],b[k]);
}
compare(result,published);writeFileSync(out,JSON.stringify(result,null,2)+'\n',{flag:'wx'});console.log(JSON.stringify(result,null,2));
