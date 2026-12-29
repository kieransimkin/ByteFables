// Recompute matched contrasts from the completed fresh-seed report.
import assert from 'node:assert/strict';
import {readFileSync,writeFileSync} from 'node:fs';
import {join} from 'node:path';
import {createHash} from 'node:crypto';
import {descendantConfig,verifyDescendantFixtureDisjointness} from './descendant-experiment-config.mjs';
import {makePublicFixtures} from './matched-fitness-search.mjs';
import {descendantSummary} from './descendant-summary.mjs';
import {pairedEffects} from './descendant-replication-effects.mjs';
const [input,output]=process.argv.slice(2);assert.ok(input,'Usage: summarize-descendant-replication.mjs ARTIFACT_DIR [OUTPUT_JSON]');
const hash=x=>createHash('sha256').update(x).digest('hex'),config=descendantConfig('replication');
const raw=readFileSync(join(input,'report.json')),report=JSON.parse(raw);
assert.equal(report.schema,'BFL-descendant-front/1');assert.deepEqual(report.config,config);
assert.deepEqual(report.runs.map(r=>r.seed),config.seeds);
assert.equal(verifyDescendantFixtureDisjointness(hash),2304);
const original=JSON.parse(readFileSync(new URL('../../docs/research-paper/descendant-front-results-v1.json',import.meta.url)));
const lockSha256={};
for(const r of report.runs){
 for(const split of ['selection','holdout'])assert.equal(hash(JSON.stringify(makePublicFixtures(r.seed,split,split==='selection'?config.selectionPerSize:config.holdoutPerSize,hash))),r[split+'FixtureSha256']);
 const b=readFileSync(join(input,'selection-'+r.seed+'.json'));assert.deepEqual(JSON.parse(b),r.locked);lockSha256[r.seed]=hash(b);
 assert.equal(r.arms.length,4);for(const a of r.arms){assert.equal(a.attempts.length,6);assert.deepEqual(a.finalists.map(f=>f.id),r.locked.find(x=>x.arm===a.arm).ids);}
}
const contrasts=descendantSummary(report.runs,config.policies,report.source.suffixId,config.descendantLimit);
assert.deepEqual(contrasts,report.contrasts);
const byPolicy=Object.fromEntries(config.policies.map(p=>[p,Object.fromEntries([32,33].map(w=>{
 const c=contrasts[p][w],old=original.policies.find(x=>x.id===p).widths.find(x=>x.bits===w*8);
 return [w,{initial:pairedEffects(old.paired),replication:pairedEffects(c.pairs.map(x=>x.distanceDelta)),replicationSeedEffects:c.pairs.map(x=>({seed:x.seed,distanceDelta:x.distanceDelta,qualityDelta:x.qualityDelta,controlSlots:x.control.slots,treatmentSlots:x.treatment.slots})),qualityDelta:c.qualityDelta,control:c.control,treatment:c.treatment}];
 }))]));
const result={schema:'BFL-descendant-replication-summary/1',reportSha256:hash(raw),initialReportSha256:original.source.reportSha256,lockSha256,byPolicy,limitations:'Initial and replication cohorts reported separately; equal seed weighting, conditional on both fronts nonempty. No inferential statistics, model promotion, security or human-memory claim.'};
writeFileSync(output??join(input,'replication-summary.json'),JSON.stringify(result,null,2)+'\n',{flag:'wx'});
console.log(JSON.stringify(byPolicy,null,2));
