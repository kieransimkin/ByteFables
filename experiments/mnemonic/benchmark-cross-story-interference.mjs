// Replay pinned public-bank and planned pilot exposure diagnostics.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {loadCodecs,buildExpandedStudy} from './compact23-recall.mjs';
import {BANK_SHA} from './audit-reviewed-paraphrases.mjs';
import {auditPublicBank,auditStudyForms} from './cross-story-interference.mjs';
const [input,bankPath]=process.argv.slice(2);assert.ok(input&&bankPath);
const bytes=readFileSync(bankPath);assert.equal(createHash('sha256').update(bytes).digest('hex'),BANK_SHA);
const census=auditPublicBank(JSON.parse(bytes.toString('utf8')));
const ledger=JSON.parse(readFileSync(new URL('../../docs/research-paper/cross-story-overlap-results-v1.json',import.meta.url),'utf8'));
for(const [split,rows] of Object.entries(ledger.results))for(const [codec,expected] of Object.entries(rows)){
 const {pairs,positive,total,max}=census.results[split][codec];
 assert.deepEqual({pairs,positive,total,max},expected,'Independent bank census mismatch');
}
const study=buildExpandedStudy(loadCodecs(input),3,{itemCount:8,itemsPerParticipant:8});
const planned=auditStudyForms(study.slots);
assert.equal(planned.forms,24);assert.equal(Object.values(planned.byCodec).reduce((a,x)=>a+x.pairs,0),672);
console.log(JSON.stringify({schema:'BFL-cross-story-interference-screen/1',bankSha256:BANK_SHA,bank:census,plannedPilot:planned},null,2));
