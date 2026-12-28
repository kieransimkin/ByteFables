import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const r=JSON.parse(readFileSync(new URL('../docs/research-paper/compact23-bounds-selected-results-v1.json',import.meta.url)));
test('bounds evidence ledger preserves source settings, counts and limitations',()=>{
 const s=r.settings;
 assert.equal(r.source.runId,52196048369);
 assert.equal(r.checks.totalReplications,s.cohortCounts.length*s.margins.length*s.scenarioIds.length*s.truthConditions.length*s.replicationsPerCondition);
 assert.equal(r.checks.nominalBoundaryTrials,s.cohortCounts.length*s.margins.length*s.scenarioIds.length*s.replicationsPerCondition);
 assert.equal(r.checks.realizedTruthContainment,r.checks.totalReplications);
 assert.deepEqual(r.checks.nominalBoundaryDeclarationsByMethod,{hoeffding:0,kl:0,mixture:0});
 for(const x of r.selected){
  assert.match(x.sha256,/^[0-9a-f]{64}$/);
  assert.equal(x.noLossAtMarginPoint10.length,7);
  assert.equal(x.noLossAtMarginPoint10.find(y=>y.scenario==='complete-data').meanIdentificationWidth,0);
  assert.equal(x.mixtureSelectedDeclarations.length,6);
  for(const y of x.mixtureSelectedDeclarations)for(const k of ['interior','noLoss'])assert.ok(Number.isInteger(y[k])&&y[k]>=0&&y[k]<=1000);
 }
 assert.equal(r.selected[1].mixtureSelectedDeclarations.find(x=>x.margin===.1&&x.scenario==='low-missingness').noLoss,928);
 assert.match(r.limitations,/not necessarily exact population contrast/);
});
