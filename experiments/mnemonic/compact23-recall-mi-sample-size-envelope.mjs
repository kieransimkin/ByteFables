// Multi-cohort, multi-margin operating-characteristic envelope for the
// all-assigned pattern-mixture multiple-imputation estimator. Synthetic data only.
import assert from 'node:assert/strict';
import {writeFileSync} from 'node:fs';
import {pathToFileURL} from 'node:url';
import {analyzeRecallTippingPointCell} from './compact23-recall-tipping.mjs';
import {DEFAULT_SCENARIOS,generateSyntheticReplication} from './compact23-recall-tipping-calibration.mjs';

const CODECS=['compact23','control24'];
const mean=xs=>xs.length?xs.reduce((a,b)=>a+b,0)/xs.length:null;
const mcse=p=>Math.sqrt(p*(1-p));
// Pointwise Monte Carlo intervals, not study confidence bounds.
export function monteCarloWilsonInterval(rate,n){
 assert.ok(Number.isFinite(rate)&&rate>=0&&rate<=1);
 assert.ok(Number.isInteger(n)&&n>0);
 const z=1.959963984540054,z2=z*z,denom=1+z2/n;
 const center=(rate+z2/(2*n))/denom;
 const half=z*Math.sqrt(rate*(1-rate)/n+z2/(4*n*n))/denom;
 return [rate===0?0:Math.max(0,center-half),rate===1?1:Math.min(1,center+half)];
}
// Nonzero disjoint seeds within a grid. The odd-domain mixer is bijective
// because its multiplier is coprime to 2^32-1.
export function precisionStreamSeeds({seed,cell,rep}){
 assert.ok(Number.isInteger(seed)&&seed>=0&&seed<=0xffffffff);
 assert.ok(Number.isInteger(cell)&&cell>=0&&cell<214748);
 assert.ok(Number.isInteger(rep)&&rep>=0&&rep<10000);
 const modulus=0xffffffff,offset=cell*20000+rep*2;
 const mix=x=>Number((BigInt(x)*2654435761n)%4294967295n)+1;
 return {dataSeed:mix((seed+offset)%modulus),analysisSeed:mix((seed+offset+1)%modulus)};
}

function validate(cfg){
 assert.ok(Array.isArray(cfg.cohortCounts)&&cfg.cohortCounts.length>0);
 assert.ok(cfg.cohortCounts.every((n,i)=>Number.isInteger(n)&&n>=3&&n<=100&&
  (i===0||n>cfg.cohortCounts[i-1])));
 assert.ok(Array.isArray(cfg.margins)&&cfg.margins.length>0);
 assert.ok(cfg.margins.every((m,i)=>Number.isFinite(m)&&m>0&&m<0.5&&
  (i===0||m>cfg.margins[i-1])));
 assert.ok(Number.isInteger(cfg.replications)&&cfg.replications>=100&&cfg.replications<=10000);
 assert.ok(Number.isInteger(cfg.imputations)&&cfg.imputations>=20&&cfg.imputations<=2000);
 assert.ok(Number.isInteger(cfg.seed)&&cfg.seed>=0&&cfg.seed<=0xffffffff);
 assert.ok(Number.isFinite(cfg.priorStrength)&&cfg.priorStrength>0&&cfg.priorStrength<=100);
 assert.ok(Number.isFinite(cfg.baseRate)&&cfg.baseRate>0&&cfg.baseRate<1);
 assert.ok(Number.isFinite(cfg.alpha)&&cfg.alpha>0&&cfg.alpha<0.2);
 assert.ok(Array.isArray(cfg.scenarios)&&cfg.scenarios.length>0);
 assert.ok(['legacy-v1','disjoint-v2'].includes(cfg.seedStrategy));
 assert.ok(cfg.cohortCounts.length*cfg.margins.length*cfg.scenarios.length*2<=214748);
 assert.ok(cfg.margins.every(m=>m<=0.30));
 assert.equal(new Set(cfg.scenarios.map(x=>x.id)).size,cfg.scenarios.length);
 for(const s of cfg.scenarios){
  assert.ok(typeof s.id==='string'&&s.id.length>0);
  assert.ok(['MAR','MNAR'].includes(s.mechanism));
  for(const k of ['attrition','ineligible','itemMissing','lowAbilityAttrition']){
   assert.ok(Number.isFinite(s[k])&&s[k]>=0&&s[k]<1);
  }
  for(const codec of CODECS){
   assert.ok(Number.isFinite(s.failureIncrement[codec])&&s.failureIncrement[codec]>=0&&s.failureIncrement[codec]<1);
   assert.ok(Number.isFinite(s.codecIncrement[codec])&&s.codecIncrement[codec]>=0&&s.codecIncrement[codec]<1);
  }
 }
}

function summarize(rows,{role,targetDifference,margin,kind,oracleShifts,alpha}){
 const n=rows.length;
 assert.ok(n>0);
 const declarations=rows.filter(x=>x.nonInferiority).length/n;
 const declarationSE=mcse(declarations)/Math.sqrt(n);
 const generatingCoverage=rows.filter(x=>x.lowerBound<=targetDifference).length/n;
 const finiteCoverage=rows.filter((x,i)=>x.lowerBound<=x.finiteCohortDelta).length/n;
 const generatingCoverageSE=mcse(generatingCoverage)/Math.sqrt(n);
 const finiteCoverageSE=mcse(finiteCoverage)/Math.sqrt(n);
 const boundary=kind==='boundary';
 return {
  role,targetDifference,margin,replications:n,
  nonInferiorityDeclarationRate:declarations,
  nonInferiorityDeclarationMonteCarloSE:declarationSE,
  nonInferiorityDeclarationMonteCarlo95:monteCarloWilsonInterval(declarations,n),
  ...(boundary?{
   falseNonInferiorityRate:declarations,
   falseNonInferiorityMonteCarloSE:declarationSE,
   falseNonInferiorityMonteCarlo95:monteCarloWilsonInterval(declarations,n),
   nominalAlpha:alpha,
   compatibleWithNominalAlpha:(()=>{
    const [lo,hi]=monteCarloWilsonInterval(declarations,n);
    return alpha>=lo&&alpha<=hi;
   })()
  }:{power:declarations}),
  lowerBoundCoverageOfGeneratingParameter:generatingCoverage,
  lowerBoundCoverageOfGeneratingParameterMonteCarloSE:generatingCoverageSE,
  lowerBoundCoverageOfGeneratingParameterMonteCarlo95:monteCarloWilsonInterval(generatingCoverage,n),
  lowerBoundCoverageOfFiniteCohortExpectedContrast:finiteCoverage,
  lowerBoundCoverageOfFiniteCohortExpectedContrastMonteCarloSE:finiteCoverageSE,
  lowerBoundCoverageOfFiniteCohortExpectedContrastMonteCarlo95:monteCarloWilsonInterval(finiteCoverage,n),
  meanEstimate:mean(rows.map(x=>x.meanDifference)),
  meanBiasAgainstGeneratingParameter:mean(rows.map(x=>x.meanDifference))-targetDifference,
  meanFiniteCohortExpectedContrast:mean(rows.map(x=>x.finiteCohortDelta)),
  meanStandardError:mean(rows.map(x=>x.standardError)),
  meanLowerBound:mean(rows.map(x=>x.lowerBound)),
  ...(oracleShifts?{
   meanOracleCommonShift:mean(oracleShifts.map(x=>x.commonShift)),
   meanOracleDifferentialShift:mean(oracleShifts.map(x=>x.differentialShift)),
   meanMissingFractionByCodec:Object.fromEntries(CODECS.map(codec=>
    [codec,mean(oracleShifts.map(x=>x.missingFractionByCodec[codec]))]))
  }:{})
 };
}

function conditionRole(scenario,condition){
 if(condition==='oracle')return 'simulator-only oracle shift; diagnostic, not estimable from real missing outcomes';
 return scenario.mechanism==='MAR'
  ?'zero-shift reference under the correctly specified MAR sensitivity model'
  :'zero-shift reference under deliberately misspecified MNAR stress conditions';
}

function runOperatingCondition({cohorts,margin,targetDifference,scenario,scenarioIndex,
 cohortIndex,marginIndex,truthIndex,cfg}){
 const zeroRows=[],oracleRows=[],oracleShifts=[],allOracleShifts=[];
 for(let rep=0;rep<cfg.replications;rep++){
  const cell=((cohortIndex*cfg.margins.length+marginIndex)*cfg.scenarios.length+scenarioIndex)*2+truthIndex;
  const streams=cfg.seedStrategy==='disjoint-v2'
   ?precisionStreamSeeds({seed:cfg.seed,cell,rep}):null;
  const seed=streams?.dataSeed??((cfg.seed+cohortIndex*10000019+marginIndex*100003+
   scenarioIndex*1009+truthIndex*131+rep*37)>>>0);
  const generated=generateSyntheticReplication({cohorts,seed,trueDifference:targetDifference,
   scenario,baseRate:cfg.baseRate});
  const analysisSeed=streams?.analysisSeed??((cfg.seed+cohortIndex*7000003+marginIndex*70001+
   scenarioIndex*701+truthIndex*43+rep*17)>>>0);
  const options={margin,alpha:cfg.alpha,imputations:cfg.imputations,
   seed:analysisSeed,priorStrength:cfg.priorStrength};
  const zero=analyzeRecallTippingPointCell(generated.key,generated.summary,
   {commonShift:0,differentialShift:0},options);
  zeroRows.push({...zero,finiteCohortDelta:generated.finiteCohortDelta,
   generatingDifference:generated.truthDifference});
  const oracle={...generated.oracleShift,missingFractionByCodec:generated.missingFractionByCodec};
  allOracleShifts.push(oracle);
  if(scenario.mechanism==='MNAR'){
   const adjusted=analyzeRecallTippingPointCell(generated.key,generated.summary,
    {commonShift:oracle.commonShift,differentialShift:oracle.differentialShift},options);
   oracleRows.push({...adjusted,finiteCohortDelta:generated.finiteCohortDelta,
    generatingDifference:generated.truthDifference});
   oracleShifts.push(oracle);
  }
 }
 const kind=Math.abs(targetDifference+margin)<1e-12?'boundary':'interior';
 return {
  targetDifference,kind,
  zeroShift:summarize(zeroRows,{role:conditionRole(scenario,'zero'),targetDifference,margin,kind,alpha:cfg.alpha}),
  oracleShift:scenario.mechanism==='MNAR'
   ?summarize(oracleRows,{role:conditionRole(scenario,'oracle'),targetDifference,margin,kind,
     oracleShifts,alpha:cfg.alpha}):null,
  diagnostics:{meanRealizedGeneratingDifference:mean(zeroRows.map(x=>x.generatingDifference)),
   meanOracleCommonShift:mean(allOracleShifts.map(x=>x.commonShift)),
   meanOracleDifferentialShift:mean(allOracleShifts.map(x=>x.differentialShift)),
   meanMissingFractionByCodec:Object.fromEntries(CODECS.map(codec=>
    [codec,mean(allOracleShifts.map(x=>x.missingFractionByCodec[codec]))]))}
 };
}

export function runTippingSampleSizeEnvelope(options={}){
 const cfg={cohortCounts:[24,32,48,64,80,96],margins:[0.05,0.10,0.15],
  replications:100,imputations:20,seed:20261231,priorStrength:2,baseRate:0.60,
  alpha:0.05,seedStrategy:'disjoint-v2',scenarios:DEFAULT_SCENARIOS,...options};
 validate(cfg);
 const results=[];
 for(let cohortIndex=0;cohortIndex<cfg.cohortCounts.length;cohortIndex++){
  const cohorts=cfg.cohortCounts[cohortIndex],marginResults=[];
  for(let marginIndex=0;marginIndex<cfg.margins.length;marginIndex++){
   const margin=cfg.margins[marginIndex],scenarioResults=[];
   for(let scenarioIndex=0;scenarioIndex<cfg.scenarios.length;scenarioIndex++){
    const scenario=cfg.scenarios[scenarioIndex];
    const boundary=runOperatingCondition({cohorts,margin,targetDifference:-margin,
     scenario,scenarioIndex,cohortIndex,marginIndex,truthIndex:0,cfg});
    const interior=runOperatingCondition({cohorts,margin,targetDifference:-margin/2,
     scenario,scenarioIndex,cohortIndex,marginIndex,truthIndex:1,cfg});
    scenarioResults.push({scenario:{id:scenario.id,label:scenario.label,mechanism:scenario.mechanism,
     attrition:scenario.attrition,ineligible:scenario.ineligible,itemMissing:scenario.itemMissing,
     failureIncrement:scenario.failureIncrement,codecIncrement:scenario.codecIncrement,
     lowAbilityAttrition:scenario.lowAbilityAttrition},
     boundary,interior});
   }
   marginResults.push({margin,interiorAlternative:-margin/2,results:scenarioResults});
  }
  results.push({cohorts,plannedParticipants:cohorts*8,results:marginResults});
 }
 return {
  schema:'BFL-compact23-recall-mi-sample-size-envelope/2',
  status:'synthetic-exploratory-calibration',
  estimand:{name:'all-assigned pattern-mixture multiple-imputation sensitivity estimand',
   definition:'Mean of eight participant-level Compact23-minus-Control24 exact-word recall proportion differences within each content cohort, with all assigned participants retained. Skipped items, ineligible participants and non-submitted participant packets are imputed under the stated pattern-mixture assumptions.',
   independentUnit:'Content cohort; one cohort-level estimate enters the one-sided Student-t lower bound.',
   method:'Production analyzeRecallTippingPointCell implementation: leave-one-participant-out cohort-rate Beta posterior, participant/cohort shrinkage, Bernoulli missing-outcome imputation and Rubin variance pooling.',
   distinction:'This is a distinct all-assigned sensitivity estimand. It must not be conflated with the eligible available-item primary-estimator candidate.'},
  design:{storyBank:8,storiesPerParticipant:8,participantsPerCohort:8,
   itemsPerCodecPerParticipant:4,appearancesPerStoryPerCodecPerCohort:4,
   plannedMinutesPerParticipant:16},
  settings:{cohortCounts:cfg.cohortCounts,plannedParticipants:cfg.cohortCounts.map(x=>x*8),
   margins:cfg.margins,replications:cfg.replications,imputations:cfg.imputations,
   seed:cfg.seed,seedStrategy:cfg.seedStrategy,monteCarloInterval:'Wilson score (pointwise 95%)',priorStrength:cfg.priorStrength,baseRate:cfg.baseRate,
   alphaOneSided:cfg.alpha},
  results,
  interpretation:{boundary:'For each margin, the boundary simulation uses true Compact23-minus-Control24 difference = -margin. Under MAR, the zero-shift false non-inferiority rate should be compatible with the one-sided alpha. Under MNAR, zero-shift is a deliberately misspecified stress condition; the simulator-only oracle shift tests whether supplying the true marginal missing-outcome shift restores calibration.',
   interior:'For each margin, interior power and lower-bound coverage are evaluated at true difference = -margin/2. Oracle-shift power under MNAR is diagnostic only and cannot be estimated from real missing outcomes.',
   precision:'The default 100 replications and 20 imputations are an exploratory CI envelope. Monte Carlo uncertainty is reported for every declaration and coverage rate; increase replications before drawing fine distinctions.',
   decision:'No margin, estimand or sample size is selected. These are conditional synthetic results, not independent statistical review, final sample-size justification or authorization to recruit.'},
  warning:'Synthetic data only. No human observations, recruitment, participant records or real mnemonic payloads are generated. Oracle shifts use simulator-known latent outcomes and are unavailable in a real study.'};
}

function main(){
 const args=process.argv.slice(2);
 const value=(name,fallback)=>{const i=args.indexOf(name);return i<0?fallback:Number(args[i+1]);};
 const string=(name,fallback)=>{const i=args.indexOf(name);return i<0?fallback:args[i+1];};
 const list=(name,fallback)=>{const i=args.indexOf(name);return i<0?fallback:args[i+1].split(',').map(Number);};
 const report=runTippingSampleSizeEnvelope({
  cohortCounts:list('--cohorts',[24,32,48,64,80,96]),
  margins:list('--margins',[0.05,0.10,0.15]),
  replications:value('--replications',100),imputations:value('--imputations',20),
  seed:value('--seed',20261231),seedStrategy:string('--seed-strategy','disjoint-v2'),priorStrength:value('--prior-strength',2),
  baseRate:value('--base-rate',0.60),alpha:value('--alpha',0.05)});
 const json=JSON.stringify(report,null,2)+'\n';
 const out=args.indexOf('--out');
 if(out>=0){assert.ok(args[out+1],'--out requires a path');writeFileSync(args[out+1],json);}
 else process.stdout.write(json);
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href)main();
