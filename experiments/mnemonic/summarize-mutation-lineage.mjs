import assert from 'node:assert/strict';
import {readFileSync,writeFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {mutationLineage} from './mutation-lineage.mjs';
const [input,expected,output]=process.argv.slice(2);assert.ok(input&&output&&/^[a-f0-9]{64}$/.test(expected??''),'Usage: summarize-mutation-lineage.mjs REPORT REPORT_SHA256 OUTPUT');
const raw=readFileSync(input);assert.equal(createHash('sha256').update(raw).digest('hex'),expected);
const report=JSON.parse(raw);assert.equal(report.schema,'BFL-descendant-front/1');
const result={schema:'BFL-mutation-lineage/1',reportSha256:expected,...mutationLineage(report),limitations:'Descriptive unique seed-genome summaries, with shared arm slots retained separately. Ancestry is not a randomized operator comparison; selected holdout genomes are dependent. No human-memory or compatibility inference.'};
writeFileSync(output,JSON.stringify(result,null,2)+'\n',{flag:'wx'});
