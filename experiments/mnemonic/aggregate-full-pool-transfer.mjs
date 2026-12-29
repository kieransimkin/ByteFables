import assert from 'node:assert/strict';
import {readFileSync,readdirSync,writeFileSync} from 'node:fs';
import {join} from 'node:path';
import {createHash} from 'node:crypto';
import {aggregate} from './full-pool-transfer.mjs';
import {config} from './panel-retention.mjs';
const [source,dir,out]=process.argv.slice(2);assert.ok(source&&dir&&out);
const hash=x=>createHash('sha256').update(x).digest('hex'),receipt=JSON.parse(readFileSync(new URL('../../docs/research-paper/panel-retention-results-v1.json',import.meta.url)));
const raw=readFileSync(join(source,'report.json'));assert.equal(hash(raw),receipt.source.reportSha256);
const report=JSON.parse(raw),locks=new Map(),shards=[],files={};
for(const seed of config().seeds){
 const run=report.runs.find(r=>r.seed===seed),b=readFileSync(join(source,'proposals-'+seed+'.json'));assert.equal(hash(b),run.lockSha256);locks.set(seed,JSON.parse(b));
 const name='seed-'+seed+'.json',raw=readFileSync(join(dir,name)),s=JSON.parse(raw);assert.equal(s.sourceReportSha256,receipt.source.reportSha256);shards.push(s);files[name]=hash(raw);
}
assert.deepEqual(readdirSync(dir).sort(),Object.keys(files).sort());
const result={...aggregate(report,locks,shards,hash),files};
writeFileSync(out,JSON.stringify(result,null,2)+'\n',{flag:'wx'});console.log(JSON.stringify({counts:result.counts,groups:result.groups},null,2));
