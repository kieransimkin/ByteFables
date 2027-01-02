import assert from 'node:assert/strict';
import {readFileSync,writeFileSync,mkdirSync,existsSync} from 'node:fs';
import {join} from 'node:path';
import {pathToFileURL} from 'node:url';

function json(path){return JSON.parse(readFileSync(path,'utf8'));}
function timeUsage(path){
 const raw=readFileSync(path,'utf8');
 const match=(re)=>{const m=raw.match(re);return m?m[1].trim():null;};
 const numeric=(re)=>{const x=match(re);return x===null?null:Number(x);};
 return {
  userSeconds:numeric(/^User time \(seconds\): ([0-9.]+)/m),
  systemSeconds:numeric(/^System time \(seconds\): ([0-9.]+)/m),
  elapsed:match(/^Elapsed \(wall clock\) time .*?: (.+)$/m),
  maxRssKiB:numeric(/^Maximum resident set size \(kbytes\): ([0-9]+)/m),
  exitStatus:numeric(/^Exit status: ([0-9]+)/m)
 };
}
function arm(dir,control){
 const dataDir=existsSync(join(dir,'census-results'))?join(dir,'census-results'):dir;
 const reportPath=existsSync(join(dataDir,'qualification','report.json'))?join(dataDir,'qualification','report.json'):join(dataDir,'report.json');
 const report=json(reportPath);
 const expectedVariant=control==='pair-only'?'actor-adaptive-pair-only-portfolio':'actor-adaptive-portfolio';
 assert.equal(report.variant,expectedVariant);
 assert.equal(report.strategy,'conflict-portfolio');
 assert.equal(report.candidateRankingControl,control);
 assert.equal(report.candidateRankingGuard,'four-dimensional');
 assert.equal(report.paletteInputs?.manifestSha256,report.manifestSha256);
 const portfolio=report.portfolio;
 assert.ok(portfolio,'portfolio receipt missing');
 const exchange=portfolio.exchange;
 assert.ok(exchange,'exchange receipt missing');
 const dimensions=control==='pair-only'?2:4;
 assert.equal(exchange.liveCapacityDimensions,4);
 assert.equal(exchange.candidateRankingScope,control==='pair-only'?'pair-only':'all-capacities');
 assert.equal(exchange.candidateRanking,control==='pair-only'?'single-insertion-pair-product-v1':'single-insertion-all-capacities-product-v2');
 assert.ok(exchange.candidateRankingDimensions.includes(dimensions));
 assert.ok(exchange.candidateRankingDimensions.every(n=>n===0||n===dimensions));
 assert.ok(exchange.capacityRankedSweeps.includes(true));
 assert.equal(exchange.checkBudget,200000);
 assert.equal(exchange.massCheckBudget,128);
 assert.equal(exchange.sweepBudget,3);
 assert.ok(exchange.checks<=exchange.checkBudget);
 assert.ok(exchange.massChecks<=exchange.massCheckBudget);
 const results=report.results.map(r=>({
  cap:r.cap,floor:r.floor,status:r.status,schedule:r.schedule?.slice(0,2)??null,
  vocabulary:r.vocabulary??null,targetMet:r.targetMet??null,genomeId:r.id??null
 }));
 return {
  report,portfolio,exchange,results,
  paletteBuildResources:timeUsage(join(dataDir,'palette-resource-usage.txt')),
  qualificationResources:timeUsage(join(dataDir,'resource-usage.txt'))
 };
}
function resultMap(a){
 return new Map(a.results.map(r=>[String(r.cap)+':'+String(r.floor),r]));
}
function comparePolicy(pairDir,fullDir,policy){
 const pair=arm(pairDir,'pair-only'),full=arm(fullDir,'four-dimensional');
 assert.equal(pair.report.policy,policy);
 assert.equal(full.report.policy,policy);
 assert.deepEqual(pair.report.paletteInputs,full.report.paletteInputs,'input provenance differs between matched arms');
 assert.equal(pair.portfolio.baselineWords,full.portfolio.baselineWords);
 assert.equal(pair.portfolio.baselineWordsSha256,full.portfolio.baselineWordsSha256,'initial selected vocabulary differs');
 assert.deepEqual(pair.portfolio.requiredSlots,full.portfolio.requiredSlots);
 assert.equal(pair.portfolio.selectedOrdering,full.portfolio.selectedOrdering,'initial portfolio ordering differs');
 for(const key of ['baselineGroupPairMass','baselineActorTripleMass','candidates']){
  assert.deepEqual(pair.portfolio[key],full.portfolio[key],'initial portfolio baseline differs: '+key);
 }
 for(const key of ['checkBudget','massCheckBudget','sweepBudget','candidateCap']){
  assert.equal(pair.exchange[key],full.exchange[key],'search budget differs: '+key);
 }
 const pm=resultMap(pair),fm=resultMap(full);
 assert.deepEqual([...pm.keys()].sort(),[...fm.keys()].sort());
 const outcomes=[...pm.keys()].sort().map(key=>({setting:key,pairOnly:pm.get(key),fourDimensional:fm.get(key)}));
 return {
  policy,matchedInputs:true,
  inputProvenance:pair.report.paletteInputs,
  paletteSha256:{pairOnly:pair.report.paletteSha256,fourDimensional:full.report.paletteSha256},
  initialPalette:{words:pair.portfolio.baselineWords,sha256:pair.portfolio.baselineWordsSha256,ordering:pair.portfolio.selectedOrdering,groupPairMass:pair.portfolio.baselineGroupPairMass,actorTripleMass:pair.portfolio.baselineActorTripleMass},
  pairOnly:{selectedWords:pair.portfolio.selectedWords,selectedWordsSha256:pair.portfolio.selectedWordsSha256,groupPairMass:pair.portfolio.selectedGroupPairMass,actorTripleMass:pair.portfolio.selectedActorTripleMass,exchange:pair.exchange,results:pair.results,paletteBuildResources:pair.paletteBuildResources,qualificationResources:pair.qualificationResources},
  fourDimensional:{selectedWords:full.portfolio.selectedWords,selectedWordsSha256:full.portfolio.selectedWordsSha256,groupPairMass:full.portfolio.selectedGroupPairMass,actorTripleMass:full.portfolio.selectedActorTripleMass,exchange:full.exchange,results:full.results,paletteBuildResources:full.paletteBuildResources,qualificationResources:full.qualificationResources},
  outcomes
 };
}
export function compareMatchedAblation(pairExact,fullExact,pairNear,fullNear){
 const exact=comparePolicy(pairExact,fullExact,'exact');
 const nearPhone=comparePolicy(pairNear,fullNear,'near-phone');
 return {
  schema:'BFL-glimmerfable-ranking-ablation/1',
  matched:true,
  treatment:'four-dimensional single-insertion ranking',
  control:'pair-only single-insertion ranking',
  invariant:'Both arms use the same ActorPairMass four-dimensional live acceptance guard, initial portfolio scoring, lexical hard screen, occupied-role preservation, candidate cap, search budgets, and compiler qualification.',
  interpretation:'Only the exchange candidate-ordering signal differs. Pair-only ranking may therefore propose a candidate rejected by the unchanged actor-triple guard; the four-dimensional arm can rank actor-capacity gains before the same candidate cap.',
  exact,nearPhone
 };
}
function markdown(summary){
 const rows=[];
 for(const policy of [summary.exact,summary.nearPhone]){
  for(const [label,arm] of [['Pair-only',policy.pairOnly],['Four-dimensional',policy.fourDimensional]]){
   const schedules=arm.results.map(r=>r.schedule?r.schedule.join('/'):r.status).join('; ');
   const build=arm.paletteBuildResources;
   rows.push('| '+policy.policy+' | '+label+' | '+arm.selectedWords+' | '+schedules+' | '+arm.exchange.checks+' | '+arm.exchange.massChecks+'/'+arm.exchange.massCheckBudget+' | '+(build.elapsed??'n/a')+' | '+(build.maxRssKiB??'n/a')+' |');
  }
 }
 return [
  '# GlimmerFable matched ranking ablation',
  '',
  'The two arms share the same lexical evidence, manifest, frozen genome, role and scene policies, opening inputs, initial selected vocabulary, portfolio scoring and four-dimensional live guard. Only the exchange candidate-ranking signal differs.',
  '',
  '| Policy | Ranking | Selected palette words | Schedule (256/264 bits) | Candidate checks | Mass checks / budget | Palette build elapsed | Peak RSS (KiB) |',
  '|---|---|---:|---|---:|---:|---|---:|',
  ...rows,
  '',
  '## Interpretation',
  '',
  'Compare final schedules and four capacity masses alongside candidate checks, full mass evaluations, refusals, and build resource usage. This is a matched ablation of the exchange-ranking signal, not a test of human memorability or a proof of compiled-language capacity beyond the reported deterministic qualification.',
  ''
 ].join('\n');
}
function main(){
 const [pairExact,fullExact,pairNear,fullNear,outDir]=process.argv.slice(2);
 assert.ok(outDir,'usage: node glimmerfable-ranking-ablation-summary.mjs pair-exact full-exact pair-near full-near output-dir');
 const summary=compareMatchedAblation(pairExact,fullExact,pairNear,fullNear);
 mkdirSync(outDir,{recursive:true});
 writeFileSync(join(outDir,'ranking-ablation-summary.json'),JSON.stringify(summary,null,2)+'\n');
 writeFileSync(join(outDir,'ranking-ablation-summary.md'),markdown(summary));
 console.log(JSON.stringify({schema:summary.schema,matched:summary.matched,exact:summary.exact.outcomes,nearPhone:summary.nearPhone.outcomes},null,2));
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href)main();
