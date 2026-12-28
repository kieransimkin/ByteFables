import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const r=JSON.parse(readFileSync(new URL('../docs/research-paper/compact23-exact-bounds-results-v1.json',import.meta.url)));
test('exact bounds ledger preserves complete condition denominators and exact target',()=>{
 const s=r.settings,n=s.replicationsPerCondition;
 assert.equal(s.truthModel,'exact-additive-v1');
 assert.equal(r.checks.totalReplications,s.cohortCounts.length*s.scenarioIds.length*s.truthConditions.length*n);
 assert.equal(r.checks.exactBoundaryTrials,s.cohortCounts.length*s.scenarioIds.length*n);
 assert.equal(r.checks.realizedTruthContainment,r.checks.totalReplications);
 assert.equal(s.truthConditions[0].populationDifference,-s.margin);
 let declarations=0;
 for(const x of r.selected){
  assert.match(x.sha256,/^[0-9a-f]{64}$/);
  assert.deepEqual(x.scenarios.map(y=>y.scenario),s.scenarioIds);
  for(const y of x.scenarios){
   assert.equal(y.mixtureDeclarationCounts.boundary,0);
   for(const k of ['interior','noLoss']){const v=y.mixtureDeclarationCounts[k];assert.ok(Number.isInteger(v)&&v>=0&&v<=n);declarations+=v;}
   if(y.scenario==='complete-data')assert.equal(y.noLossMeanIdentificationWidthRounded6,0);
  }
 }
 assert.equal(declarations,r.checks.allDeclarationsByMethod.mixture);
 for(const m of ['hoeffding','kl','mixture']){assert.equal(r.checks.exactPopulationCoverageByMethod[m],21000);assert.equal(r.checks.boundaryDeclarationsByMethod[m],0);}
 assert.match(r.limitations,/No human observations/);
});
