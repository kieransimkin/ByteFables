// Multi-margin, multi-design sample-size envelope for the candidate eligible
// available-item participant-paired estimand. Synthetic data only.
import assert from 'node:assert/strict';
import {writeFileSync} from 'node:fs';
import {pathToFileURL} from 'node:url';
import {simulateExpandedScenario} from './compact23-recall-expanded.mjs';

const DEFAULT_DESIGNS=[
 {name:'12-item-bank-6-per-person',itemCount:12,itemsPerParticipant:6},
 {name:'8-item-bank-8-per-person',itemCount:8,itemsPerParticipant:8},
 {name:'16-item-bank-8-per-person',itemCount:16,itemsPerParticipant:8}
];
const DEFAULT_SCENARIOS=[
 {name:'MCAR 2%',itemMissingProbability:0.02,incorrectResponseMissingIncrement:0,
  incorrectResponseMissingIncrementByCodec:null,compact23MissingIncrement:0,
  interpretation:'Item and participant missingness independent of codec and latent recall outcome.'},
 {name:'codec-dependent MAR',itemMissingProbability:0.02,incorrectResponseMissingIncrement:0,
  incorrectResponseMissingIncrementByCodec:null,compact23MissingIncrement:0.08,
  interpretation:'Compact23 items have eight percentage points more missingness, independent of latent recall outcome.'},
 {name:'equal failure-dependent MNAR',itemMissingProbability:0.02,incorrectResponseMissingIncrement:0,
  incorrectResponseMissingIncrementByCodec:{compact23:0.25,control24:0.25},compact23MissingIncrement:0,
  interpretation:'Incorrect latent responses are 25 percentage points more likely to be missing under both codecs.'},
 {name:'differential failure-dependent MNAR',itemMissingProbability:0.02,incorrectResponseMissingIncrement:0,
  incorrectResponseMissingIncrementByCodec:{compact23:0.35,control24:0.10},compact23MissingIncrement:0,
  interpretation:'Incorrect latent Compact23 responses are 35 percentage points more likely to be missing; Control24 failures receive a 10-point increment.'}
];
const METHOD_KEYS={
 primary:'available-item participant pairs',
 completeCase:'complete-case participant pairs',
 worstCase:'worst-case missing-data bound'
};
function rateRecord(result,replications){
 const rate=result.power,se=result.monteCarloSE;
 return {rate,monteCarloSE:se,
  monteCarlo95:[Math.max(0,rate-1.96*se),Math.min(1,rate+1.96*se)],
  replications};
}
function methodResult(row,key,margin,replications){
 const method=row.methods[METHOD_KEYS[key]];
 const result=method.margins.find(x=>Math.abs(x.margin-margin)<1e-12);
 assert.ok(result,'Missing '+key+' result for margin '+margin);
 return {rate:rateRecord(result,replications),meanDifference:method.meanDifference,
  meanParticipantsUsedPerCohort:method.meanParticipantsUsedPerCohort};
}
function validateConfig(cfg){
 assert.ok(Array.isArray(cfg.designs)&&cfg.designs.length>0);
 assert.ok(new Set(cfg.designs.map(x=>x.name)).size===cfg.designs.length);
 assert.ok(Array.isArray(cfg.scenarios)&&cfg.scenarios.length>0);
 assert.ok(new Set(cfg.scenarios.map(x=>x.name)).size===cfg.scenarios.length);
 assert.ok(Array.isArray(cfg.margins)&&cfg.margins.length>0);
 assert.ok(cfg.margins.every((x,i)=>Number.isFinite(x)&&x>0&&x<0.5&&
  (i===0||x>cfg.margins[i-1])));
 assert.ok(Array.isArray(cfg.cohortCounts)&&cfg.cohortCounts.length>0);
 assert.ok(cfg.cohortCounts.every((x,i)=>Number.isInteger(x)&&x>=3&&
  (i===0||x>cfg.cohortCounts[i-1])));
 assert.ok(Number.isFinite(cfg.alternativeDifference)&&cfg.alternativeDifference<0&&
  cfg.alternativeDifference>=-0.3);
 assert.ok(Number.isFinite(cfg.baseRate)&&cfg.baseRate>0&&cfg.baseRate<1);
 assert.ok(Number.isFinite(cfg.attrition)&&cfg.attrition>=0&&cfg.attrition<1);
 assert.ok(Number.isFinite(cfg.itemMissingProbability)&&cfg.itemMissingProbability>=0&&cfg.itemMissingProbability<1);
 assert.ok(Number.isInteger(cfg.replications)&&cfg.replications>=100&&cfg.replications<=10000);
 assert.ok(Number.isInteger(cfg.seed)&&cfg.seed>=0&&cfg.seed<=0xffffffff);
 assert.ok(Number.isFinite(cfg.alpha)&&cfg.alpha>0&&cfg.alpha<0.2);
 assert.ok(Number.isFinite(cfg.targetPower)&&cfg.targetPower>0&&cfg.targetPower<1);
 for(const scenario of cfg.scenarios){
  assert.ok(Number.isFinite(scenario.compact23MissingIncrement)&&scenario.compact23MissingIncrement>=0&&scenario.compact23MissingIncrement<1);
  assert.ok(Number.isFinite(scenario.incorrectResponseMissingIncrement)&&scenario.incorrectResponseMissingIncrement>=0&&scenario.incorrectResponseMissingIncrement<1);
  if(scenario.incorrectResponseMissingIncrementByCodec){
   for(const codec of ['compact23','control24']){
    const v=scenario.incorrectResponseMissingIncrementByCodec[codec]??scenario.incorrectResponseMissingIncrement;
    assert.ok(Number.isFinite(v)&&v>=0&&v<1);
   }
  }
 }
}
function minCohorts(cells,targetPower,alpha){
 return cells.find(x=>x.primary.boundaryFalseNonInferiority.rate.rate<=alpha&&
  x.primary.interiorPower.rate.rate>=targetPower)?.cohorts??null;
}

export function runDesignEnvelope(options={}){
 const cfg={designs:DEFAULT_DESIGNS,scenarios:DEFAULT_SCENARIOS,
  margins:[0.05,0.075,0.10,0.125,0.15],cohortCounts:[24,32,48,64,80,96],
  alternativeDifference:-0.05,baseRate:0.60,attrition:0.15,itemMissingProbability:0.02,
  replications:1000,seed:20261231,alpha:0.05,targetPower:0.80,...options};
 validateConfig(cfg);
 const scenarios=[];
 let runIndex=0;
 for(let designIndex=0;designIndex<cfg.designs.length;designIndex++){
  const design=cfg.designs[designIndex];
  for(let scenarioIndex=0;scenarioIndex<cfg.scenarios.length;scenarioIndex++){
   const missingness=cfg.scenarios[scenarioIndex];
   const run=(trueDifference,margins,seedOffset)=>{
    const result=simulateExpandedScenario({...design,baseRate:cfg.baseRate,trueDifference,margins,
     cohortCounts:cfg.cohortCounts,replications:cfg.replications,seed:(cfg.seed+seedOffset)>>>0,
     alpha:cfg.alpha,attrition:cfg.attrition,itemMissingProbability:cfg.itemMissingProbability,
     itemMissingProbability:missingness.itemMissingProbability??cfg.itemMissingProbability,
     incorrectResponseMissingIncrement:missingness.incorrectResponseMissingIncrement,
     incorrectResponseMissingIncrementByCodec:missingness.incorrectResponseMissingIncrementByCodec,
     compact23MissingIncrement:missingness.compact23MissingIncrement});
    return new Map(result.results.map(row=>[row.cohorts,row]));
   };
   const alternative=run(cfg.alternativeDifference,cfg.margins,runIndex++*1009+1);
   const noLoss=run(0,cfg.margins,runIndex++*1009+1);
   const boundaryByMargin=new Map();
   for(const margin of cfg.margins){
    boundaryByMargin.set(margin,run(-margin,[margin],runIndex++*1009+1));
   }
   const marginResults=[];
   for(const margin of cfg.margins){
    const cells=[];
    for(const cohorts of cfg.cohortCounts){
     const alt=alternative.get(cohorts),nullLoss=noLoss.get(cohorts),boundary=boundaryByMargin.get(margin).get(cohorts);
     const primaryBoundary=methodResult(boundary,'primary',margin,cfg.replications);
     const primaryAlt=methodResult(alt,'primary',margin,cfg.replications);
     const primaryNoLoss=methodResult(nullLoss,'primary',margin,cfg.replications);
     const completeBoundary=methodResult(boundary,'completeCase',margin,cfg.replications);
     const completeAlt=methodResult(alt,'completeCase',margin,cfg.replications);
     const worstBoundary=methodResult(boundary,'worstCase',margin,cfg.replications);
     const worstAlt=methodResult(alt,'worstCase',margin,cfg.replications);
     cells.push({cohorts,plannedParticipants:cohorts*8,
      plannedMinutesPerParticipant:design.itemsPerParticipant*2,
      primary:{boundaryFalseNonInferiority:primaryBoundary,interiorPower:primaryAlt,noLossPower:primaryNoLoss},
      completeCase:{boundaryFalseNonInferiority:completeBoundary,interiorPower:completeAlt},
      worstCase:{boundaryFalseNonInferiority:worstBoundary,interiorPower:worstAlt}});
    }
    marginResults.push({margin,alternativeDifference:cfg.alternativeDifference,
     alternativePosition:Math.abs(cfg.alternativeDifference)<margin?'interior':
      Math.abs(cfg.alternativeDifference)===margin?'boundary':'outside-non-inferiority-region',
     primaryMinimumCohortsMeetingEstimatedTypeIAndPower:
      Math.abs(cfg.alternativeDifference)<margin?minCohorts(cells,cfg.targetPower,cfg.alpha):null,
     cells});
   }
   scenarios.push({design,missingness:{name:missingness.name,interpretation:missingness.interpretation,
    itemMissingProbability:missingness.itemMissingProbability??cfg.itemMissingProbability,attrition:cfg.attrition,
    incorrectResponseMissingIncrement:missingness.incorrectResponseMissingIncrement,
    incorrectResponseMissingIncrementByCodec:missingness.incorrectResponseMissingIncrementByCodec,
    compact23MissingIncrement:missingness.compact23MissingIncrement},
    marginResults});
  }
 }
 return {schema:'BFL-compact23-recall-design-envelope/1',status:'synthetic-design-planning',
  estimand:{name:'eligible available-item participant-paired candidate',
   definition:'Within each eligible submitted participant, mean exact-word recall for observed Compact23 items minus mean exact-word recall for observed Control24 items; participant contrasts are averaged within each content cohort; content cohort is the independent unit.',
   primaryMethod:METHOD_KEYS.primary,comparators:[METHOD_KEYS.completeCase,METHOD_KEYS.worstCase],
   warning:'This is the current draft candidate, not an approved primary estimand. Protocol-ineligible participants are not separately simulated; attrition is represented as participant loss.'},
  settings:{cohorts:cfg.cohortCounts,participantsPerCohort:8,
   designs:cfg.designs,margins:cfg.margins,alternativeDifference:cfg.alternativeDifference,
   baseRate:cfg.baseRate,attrition:cfg.attrition,itemMissingProbability:cfg.itemMissingProbability,
   replications:cfg.replications,seed:cfg.seed,alphaOneSided:cfg.alpha,
   targetPower:cfg.targetPower,studySecondsPerItem:120},
  scenarios,
  interpretation:{typeI:'Each margin is separately calibrated at its own non-inferiority boundary (true difference = -margin). The reported boundary rate is the probability of incorrectly declaring non-inferiority under the simulated boundary data-generating process.',
   power:'Interior power is evaluated at the fixed alternative difference, here -5 percentage points. A margin of 5 points therefore places that alternative exactly on the boundary; larger margins place it inside the non-inferiority region.',
   minimum:'The exploratory minimum cohort count is the first tested size whose estimated primary boundary false-declaration rate is at most alpha and whose estimated interior power is at least the target. It is not a confidence-certified sample-size recommendation.',
   missingness:'The available-item estimator is expected to be unreliable under outcome-dependent MNAR. Increasing cohort count can reduce random error but cannot repair systematic selection bias. The all-assigned pattern-mixture sensitivity estimator is a distinct estimand and is not powered by this envelope.',
   decision:'No margin or estimand is selected. Results are conditional synthetic design-planning evidence only, not independent statistical review, a final sample-size justification, or authorization to recruit.'},
  warning:'Synthetic outcomes only. No human observations, recruitment, participant records, or real mnemonic payloads are generated.'};
}

function main(){
 const args=process.argv.slice(2);
 const value=(name,fallback)=>{const i=args.indexOf(name);return i<0?fallback:Number(args[i+1]);};
 const out=args.indexOf('--out');
 const report=runDesignEnvelope({replications:value('--replications',1000),seed:value('--seed',20261231)});
 const json=JSON.stringify(report,null,2)+'\n';
 if(out>=0){assert.ok(args[out+1],'--out requires a path');writeFileSync(args[out+1],json);}
 else process.stdout.write(json);
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href)main();
