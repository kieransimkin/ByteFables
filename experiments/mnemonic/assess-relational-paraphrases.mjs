import assert from 'node:assert/strict';
import {readFileSync,writeFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {evaluate} from './relational-paraphrase-benchmark.mjs';
const [out]=process.argv.slice(2);assert.ok(out,'Usage: assess-relational-paraphrases.mjs OUTPUT');
const bytes=readFileSync(new URL('./relational-paraphrase-corpus-v1.json',import.meta.url)),c=JSON.parse(bytes);
const result=evaluate(c);
assert.equal(result.summary.all.overall.structuredCorrect,result.counts.cases,'Typed labels must agree with engine');
assert.equal(result.summary.all.overall.canonical.correct,result.counts.cases,'Canonical control must pass');
const report={schema:'BFL-relational-paraphrase-baseline/1',corpusSha256:createHash('sha256').update(bytes).digest('hex'),...result,
 limitations:'Original synthetic authored language, not independent human labels. Canonical control shares parser grammar. Unknown, unsupported and invalid context distinguished. No training or promotion.'};
writeFileSync(out,JSON.stringify(report,null,2)+'\n',{flag:'wx'});console.log(JSON.stringify({counts:result.counts,summary:result.summary},null,2));
