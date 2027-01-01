// Hosted smoke test of the actual local preview against the audited live panel.
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {readFileSync,writeFileSync} from 'node:fs';
import {loadModels} from './glimmerfable-profile-recovery.mjs';
import {ORDERS,scorers} from './glimmerfable-live-priority.mjs';
import {preview,recoverPreview,publicFixture} from './glimmerfable-public-preview.mjs';
const sha=b=>createHash('sha256').update(b).digest('hex');
const ledger=JSON.parse(readFileSync(new URL('../../docs/research-paper/glimmerfable-live-priority-hosted-v1.json',import.meta.url)));
const checked=(p,d)=>{const b=readFileSync(p);assert.equal(sha(b),d);return JSON.parse(b);};
const [frozen,extended,original,panelPath,livePath,out]=process.argv.slice(2);
assert.ok(out,'Usage: qualify-glimmerfable-public-preview.mjs FROZEN EXTENDED ORIGINAL PANEL LIVE OUT');
const panel=checked(panelPath,ledger.panelSha256);
const live=checked(livePath,ledger.reportSha256);
assert.equal(live.panelSha256,ledger.panelSha256);
assert.equal(live.priorityReportSha256,ledger.priorityReportSha256);
assert.equal(live.fixtureDigest,ledger.fixtureDigest);
assert.deepEqual(live.orders,ORDERS);
assert.deepEqual(live.models,panel.models);
const loaded=loadModels(frozen,extended,original,panel);
const input={panel,...loaded,score:scorers(extended,loaded.genomes)};
const rows=new Map(live.rows.map(r=>[r.genomeId+'/'+r.bytes+'/'+r.index,r]));
assert.equal(rows.size,640);
const records=[];
let profileChecks=0,recoveryChecks=0;
for(const bytes of [32,33])for(const index of [0,31])for(const pool of ['all','glimmer']){
 const r=preview(input,bytes,index,pool,ORDERS.map(o=>o.join('/')));
 assert.equal(r.candidatesEvaluated,pool==='all'?10:8);
 const old=live.summary[String(bytes)][pool].fixtures[index];
 assert.equal(old.index,index);
 for(const p of r.profiles){
  const expected=old.profiles[p.name];
  assert.deepEqual(p.winners.map(w=>w.genomeId),expected.ids);
  assert.deepEqual(p.order,p.name.split('/'));
  for(const winner of p.winners){
   const prior=rows.get(winner.genomeId+'/'+bytes+'/'+index);
   assert.ok(prior);
   assert.equal(winner.textSha256,prior.textSha256);
   assert.equal(sha(winner.record.text),prior.textSha256);
   assert.equal(winner.words,prior.words);assert.deepEqual(winner.scores,prior.scores);
   assert.equal(winner.explicitRecovery,true);
   assert.equal(recoverPreview(winner.record,bytes,index,loaded.models).payloadHex,publicFixture(bytes,index).payload);
   recoveryChecks++;
  }
  profileChecks++;
 }
 records.push(r);
}
assert.equal(profileChecks,208);
writeFileSync(out,JSON.stringify({schema:'BFL-glimmerfable-public-preview-qualification/1',
 liveReportSha256:ledger.reportSha256,profileChecks,recoveryChecks,records,
 selectedModel:null,humanMemorabilityMeasured:false,
 limitations:'Fixed public examples only. Replay against archived live scores, not a universal recovery or human preference claim.'},null,2)+'\n',{flag:'wx'});
