// Expanded balanced-incomplete-block designs and participant-paired recall analysis.
// All generated outcomes are synthetic planning data, never human observations.
import assert from 'node:assert/strict';
import {writeFileSync} from 'node:fs';
import {pathToFileURL} from 'node:url';
import {studentTQuantile} from './compact23-recall-design.mjs';

const LABELS=['compact23','control24'];
const DEFAULT_DESIGNS=[
 {name:'current-4x4',itemCount:4,itemsPerParticipant:4},
 {name:'8-item-bank-4-per-person',itemCount:8,itemsPerParticipant:4},
 {name:'12-item-bank-6-per-person',itemCount:12,itemsPerParticipant:6},
 {name:'8-item-bank-8-per-person',itemCount:8,itemsPerParticipant:8},
 {name:'16-item-bank-8-per-person',itemCount:16,itemsPerParticipant:8}
];
const DEFAULT_COHORTS=[4,8,12,16,24,32,48];
const mean=xs=>xs.length?xs.reduce((a,b)=>a+b,0)/xs.length:null;
const clamp=(x,lo,hi)=>Math.max(lo,Math.min(hi,x));
const logit=p=>Math.log(p/(1-p));
const logistic=x=>1/(1+Math.exp(-x));

function rngFor(seed){
 let state=seed>>>0;if(state===0)state=0x9e3779b9;
 return ()=>{state^=state<<13;state^=state>>>17;state^=state<<5;return (state>>>0)/4294967296;};
}
function normal(rng){
 const u=Math.max(Number.MIN_VALUE,1-rng()),v=1-rng();
 return Math.sqrt(-2*Math.log(u))*Math.cos(2*Math.PI*v);
}

/**
 * Eight-participant balanced incomplete block:
 * - four cyclic story blocks, each used by two participants;
 * - the paired participants receive opposite codec assignments at every
 *   story-position cell;
 * - each participant receives half of each codec;
 * - each story appears equally often in each codec and each position is
 *   balanced across codecs.
 *
 * itemCount must be divisible by four; itemsPerParticipant must be even;
 * 4*itemsPerParticipant/itemCount must be an integer.
 */
export function balancedIncompleteAssignments(cohort,{itemCount,itemsPerParticipant}){
 assert.ok(Number.isInteger(cohort)&&cohort>=0);
 assert.ok(Number.isInteger(itemCount)&&itemCount>=4&&itemCount%4===0);
 assert.ok(Number.isInteger(itemsPerParticipant)&&itemsPerParticipant>=2&&itemsPerParticipant%2===0&&itemsPerParticipant<=itemCount);
 const appearancesPerCodec=4*itemsPerParticipant/itemCount;
 assert.ok(Number.isInteger(appearancesPerCodec)&&appearancesPerCodec>=1,
  'itemCount must divide four times itemsPerParticipant');
 const forms=[];
 for(let block=0;block<4;block++){
  const start=block*(itemCount/4);
  for(let orientation=0;orientation<2;orientation++){
   forms.push({slot:'p-'+cohort+'-'+block+'-'+orientation,cohort,block,orientation,
    items:Array.from({length:itemsPerParticipant},(_,position)=>{
     const item=(start+position)%itemCount;
     return {item,position,codec:LABELS[orientation^(position%2)]};
    })});
  }
 }
 return forms;
}

function validateDesign(design){
 const forms=balancedIncompleteAssignments(0,design);
 const {itemCount,itemsPerParticipant}=design;
 const appearancesPerCodec=4*itemsPerParticipant/itemCount;
 const byItemCodec=Array.from({length:itemCount},()=>[0,0]);
 const byPositionCodec=Array.from({length:itemsPerParticipant},()=>[0,0]);
 const byItemPosition=Array.from({length:itemCount},()=>Array.from({length:itemsPerParticipant},()=>[0,0]));
 for(const form of forms){
  assert.equal(new Set(form.items.map(x=>x.item)).size,itemsPerParticipant);
  assert.equal(form.items.filter(x=>x.codec==='compact23').length,itemsPerParticipant/2);
  assert.equal(form.items.filter(x=>x.codec==='control24').length,itemsPerParticipant/2);
  for(const x of form.items){
   const c=LABELS.indexOf(x.codec);
   byItemCodec[x.item][c]++;
   byPositionCodec[x.position][c]++;
   byItemPosition[x.item][x.position][c]++;
  }
 }
 for(const counts of byItemCodec)assert.deepEqual(counts,[appearancesPerCodec,appearancesPerCodec]);
 for(const counts of byPositionCodec)assert.deepEqual(counts,[4,4]);
 for(const cells of byItemPosition)for(const counts of cells){assert.ok(counts[0]===counts[1]);assert.ok(counts[0]===0||counts[0]===1);}
 return {participantsPerCohort:8,appearancesPerItemPerCodec:appearancesPerCodec,
  plannedExposures:8*itemsPerParticipant};
}

function summarizeCohorts(deltas,margins,alpha){
 const usable=deltas.filter(Number.isFinite);
 if(usable.length<3)return margins.map(m=>({margin:m,lowerBound:null,meanDifference:null,cohorts:usable.length,nonInferiority:false}));
 const avg=mean(usable),variance=usable.reduce((s,x)=>s+(x-avg)**2,0)/(usable.length-1);
 const lower=avg-studentTQuantile(1-alpha,usable.length-1)*Math.sqrt(variance/usable.length);
 return margins.map(m=>({margin:m,lowerBound:lower,meanDifference:avg,cohorts:usable.length,nonInferiority:lower>-m}));
}

export function simulateExpandedScenario(options={}){
 const cfg={baseRate:0.6,trueDifference:0,margins:[0.10],cohortCounts:DEFAULT_COHORTS,
  itemCount:8,itemsPerParticipant:4,replications:1500,seed:20261228,alpha:0.05,
  attrition:0.15,itemMissingProbability:0.02,incorrectResponseMissingIncrement:0,compact23MissingIncrement:0,
  participantLogitSd:0.7,itemLogitSd:0.5,
  participantTreatmentSd:0.04,itemTreatmentSd:0.04,cohortTreatmentSd:0.02,
  positionEffectPerStep:-0.01,participantFatigueSd:0.005,studySecondsPerItem:120,...options};
 const design={itemCount:cfg.itemCount,itemsPerParticipant:cfg.itemsPerParticipant};
 const balance=validateDesign(design);
 assert.ok(cfg.baseRate>0&&cfg.baseRate<1);
 assert.ok(Number.isFinite(cfg.trueDifference)&&cfg.trueDifference>=-0.3&&cfg.trueDifference<=0.3);
 assert.ok(cfg.margins.length>0&&cfg.margins.every(x=>x>0&&x<0.5));
 assert.ok(cfg.cohortCounts.length>0&&cfg.cohortCounts.every((x,i)=>Number.isInteger(x)&&x>=3&&(i===0||x>cfg.cohortCounts[i-1])));
 assert.ok(Number.isInteger(cfg.replications)&&cfg.replications>=100);
 assert.ok(Number.isInteger(cfg.seed)&&cfg.seed>=0&&cfg.seed<=0xffffffff);
 for(const k of ['attrition','itemMissingProbability','incorrectResponseMissingIncrement','compact23MissingIncrement'])assert.ok(cfg[k]>=0&&cfg[k]<1);
 for(const k of ['participantLogitSd','itemLogitSd','participantTreatmentSd','itemTreatmentSd','cohortTreatmentSd','participantFatigueSd'])assert.ok(cfg[k]>=0);
 assert.ok(Number.isFinite(cfg.positionEffectPerStep));
 assert.ok(Number.isInteger(cfg.studySecondsPerItem)&&cfg.studySecondsPerItem>0);
 assert.ok(cfg.alpha>0&&cfg.alpha<0.2);

 const rng=rngFor(cfg.seed),maxC=Math.max(...cfg.cohortCounts),targets=new Set(cfg.cohortCounts);
 const formsByCohort=Array.from({length:maxC},(_,cohort)=>balancedIncompleteAssignments(cohort,design));
 const stats=new Map(cfg.cohortCounts.map(n=>[n,{
  complete:{successes:cfg.margins.map(()=>0),sumDifference:0,pairs:0},
  available:{successes:cfg.margins.map(()=>0),sumDifference:0,pairs:0},
  worstCase:{successes:cfg.margins.map(()=>0),sumDifference:0,pairs:0},
  totalComplete:0,totalAvailable:0
 }]));
 for(let rep=0;rep<cfg.replications;rep++){
  const completeCohortDeltas=[],availableCohortDeltas=[],worstCaseCohortDeltas=[];
  let completeTotal=0,availableTotal=0;
  for(let cohort=0;cohort<maxC;cohort++){
   const itemEffects=Array.from({length:cfg.itemCount},()=>normal(rng)*cfg.itemLogitSd);
   const itemTreatmentEffects=Array.from({length:cfg.itemCount},()=>normal(rng)*cfg.itemTreatmentSd);
   const cohortShift=normal(rng)*cfg.cohortTreatmentSd;
   const completeParticipantDeltas=[],availableParticipantDeltas=[],worstCaseParticipantDeltas=[];
   for(const form of formsByCohort[cohort]){
    if(rng()<cfg.attrition){worstCaseParticipantDeltas.push(-1);continue;}
    const ability=normal(rng)*cfg.participantLogitSd;
    const personalShift=normal(rng)*cfg.participantTreatmentSd;
    const fatigueSlope=normal(rng)*cfg.participantFatigueSd;
    const outcomes={compact23:[],control24:[]},worstCase={compact23:[],control24:[]};
    let observed=0;
    for(const exposure of form.items){
     const position=exposure.position;
     const p0=clamp(logistic(logit(cfg.baseRate)+ability+itemEffects[exposure.item]
      +cfg.positionEffectPerStep*position+fatigueSlope*position),0.001,0.999);
     const p1=clamp(p0+cfg.trueDifference+cohortShift+personalShift+itemTreatmentEffects[exposure.item],0.001,0.999);
     const probability=exposure.codec==='compact23'?p1:p0;
     const recalled=rng()<probability?1:0;
     const missingProbability=clamp(cfg.itemMissingProbability
      +(recalled===0?cfg.incorrectResponseMissingIncrement:0)
      +(exposure.codec==='compact23'?cfg.compact23MissingIncrement:0),0,0.95);
     if(rng()<missingProbability){worstCase[exposure.codec].push(exposure.codec==='compact23'?0:1);continue;}
     outcomes[exposure.codec].push(recalled);worstCase[exposure.codec].push(recalled);observed++;
    }
    worstCaseParticipantDeltas.push(mean(worstCase.compact23)-mean(worstCase.control24));
    if(outcomes.compact23.length&&outcomes.control24.length){
     availableParticipantDeltas.push(mean(outcomes.compact23)-mean(outcomes.control24));
    }
    if(observed===cfg.itemsPerParticipant){
     completeParticipantDeltas.push(mean(outcomes.compact23)-mean(outcomes.control24));
    }
   }
   completeTotal+=completeParticipantDeltas.length;
   availableTotal+=availableParticipantDeltas.length;
   completeCohortDeltas.push(mean(completeParticipantDeltas));
   availableCohortDeltas.push(mean(availableParticipantDeltas));
   worstCaseCohortDeltas.push(mean(worstCaseParticipantDeltas));
   const n=cohort+1;
   if(targets.has(n)){
    const row=stats.get(n);
    const c=summarizeCohorts(completeCohortDeltas,cfg.margins,cfg.alpha);
    const a=summarizeCohorts(availableCohortDeltas,cfg.margins,cfg.alpha);
    const w=summarizeCohorts(worstCaseCohortDeltas,cfg.margins,cfg.alpha);
    c.forEach((x,i)=>{if(x.nonInferiority)row.complete.successes[i]++;});
    a.forEach((x,i)=>{if(x.nonInferiority)row.available.successes[i]++;});
    w.forEach((x,i)=>{if(x.nonInferiority)row.worstCase.successes[i]++;});
    row.complete.sumDifference+=mean(completeCohortDeltas.filter(Number.isFinite))??0;
    row.available.sumDifference+=mean(availableCohortDeltas.filter(Number.isFinite))??0;
    row.worstCase.sumDifference+=mean(worstCaseCohortDeltas.filter(Number.isFinite))??0;
    row.complete.pairs+=completeTotal;
    row.available.pairs+=availableTotal;
    row.worstCase.pairs+=n*8;
    row.totalComplete+=completeTotal;
    row.totalAvailable+=availableTotal;
   }
  }
 }
 return {schema:'BFL-compact23-expanded-recall-simulation/1',
  design:{name:cfg.name??'custom',...design,...balance,plannedMinutesPerParticipant:cfg.itemsPerParticipant*cfg.studySecondsPerItem/60},
  baseRate:cfg.baseRate,trueDifference:cfg.trueDifference,replications:cfg.replications,seed:cfg.seed,
  assumptions:{alphaOneSided:cfg.alpha,attrition:cfg.attrition,itemMissingProbability:cfg.itemMissingProbability,
   participantLogitSd:cfg.participantLogitSd,itemLogitSd:cfg.itemLogitSd,
   participantTreatmentSd:cfg.participantTreatmentSd,itemTreatmentSd:cfg.itemTreatmentSd,
   cohortTreatmentSd:cfg.cohortTreatmentSd,positionEffectPerStep:cfg.positionEffectPerStep,
   incorrectResponseMissingIncrement:cfg.incorrectResponseMissingIncrement,compact23MissingIncrement:cfg.compact23MissingIncrement,
   participantFatigueSd:cfg.participantFatigueSd,studySecondsPerItem:cfg.studySecondsPerItem,
   missingness:'Base item-missing probability plus optional extra missingness after an incorrect latent response and/or for Compact23. Missing responses are not scored as failures in the available-item estimator.',
   pairedEstimand:'Within-participant mean exact-word recall difference (Compact23 minus Control24), using observed items in both codecs.',
   independentUnit:'Content cohort; one cohort-level paired estimate enters the one-sided Student-t interval.'},
  results:cfg.cohortCounts.map(n=>{
   const row=stats.get(n),methods={};
   for(const [key,label] of [['complete','complete-case participant pairs'],['available','available-item participant pairs'],['worstCase','worst-case missing-data bound']]){
    const stat=row[key],power=stat.successes.map(x=>x/cfg.replications);
    methods[label]={margins:cfg.margins.map((margin,i)=>({margin,power:power[i],
     monteCarloSE:Math.sqrt(power[i]*(1-power[i])/cfg.replications)})),
     meanDifference:stat.sumDifference/cfg.replications,
     meanPairedParticipantsPerCohort:stat.pairs/(cfg.replications*n)};
   }
   return {cohorts:n,plannedParticipants:n*8,distinctStories:n*cfg.itemCount,
    plannedStoryExposures:n*8*cfg.itemsPerParticipant,
    plannedMinutesPerParticipant:cfg.itemsPerParticipant*cfg.studySecondsPerItem/60,
    meanCompletePairsPerCohort:row.totalComplete/(cfg.replications*n),
    meanAvailablePairsPerCohort:row.totalAvailable/(cfg.replications*n),methods};
  })};
}

export function runMissingnessSensitivity(options={}){
 const designs=options.designs??[
  {name:'current-4x4',itemCount:4,itemsPerParticipant:4},
  {name:'8-item-bank-8-per-person',itemCount:8,itemsPerParticipant:8}
 ];
 const missingnessCases=options.missingnessCases??[
  {name:'MCAR 2%',itemMissingProbability:0.02,incorrectResponseMissingIncrement:0,compact23MissingIncrement:0},
  {name:'failure-dependent missingness',itemMissingProbability:0.02,incorrectResponseMissingIncrement:0.25,compact23MissingIncrement:0},
  {name:'Compact23-dependent missingness',itemMissingProbability:0.02,incorrectResponseMissingIncrement:0,compact23MissingIncrement:0.08}
 ];
 const trueDifferences=options.trueDifferences??[-0.10,0],cohortCounts=options.cohortCounts??[24,48];
 const replications=options.replications??1000,seed=options.seed??20261229;
 let index=0;const scenarios=[];
 for(const design of designs)for(const missingness of missingnessCases)for(const trueDifference of trueDifferences){
  const result=simulateExpandedScenario({...design,baseRate:options.baseRate??0.6,trueDifference,
   margins:options.margins??[0.10],cohortCounts,replications,seed:(seed+index*104729)>>>0,
   attrition:options.attrition??0.15,positionEffectPerStep:options.positionEffectPerStep??-0.01,
   participantFatigueSd:options.participantFatigueSd??0.005,...missingness,name:design.name});
  scenarios.push({design:result.design,missingness,trueDifference,baseRate:result.baseRate,
   assumptions:result.assumptions,results:result.results});
  index++;
 }
 return {schema:'BFL-compact23-recall-missingness-sensitivity/1',
  method:'Compare complete-case, available-item paired and worst-case missing-data-bound estimators under MCAR, outcome-dependent and codec-dependent missingness.',
  replications,seed,scenarios,
  warning:'Synthetic assumptions only. The available-item estimator relies on missing-at-random assumptions; the worst-case bound imputes every missing Compact23 outcome as failure and every missing Control24 outcome as success, including total participant attrition.'};
}

export function runExpandedSensitivity(options={}){
 const designs=options.designs??DEFAULT_DESIGNS;
 const baseRates=options.baseRates??[0.6],trueDifferences=options.trueDifferences??[-0.05,0];
 const cohortCounts=options.cohortCounts??DEFAULT_COHORTS,margins=options.margins??[0.10];
 const replications=options.replications??1500,seed=options.seed??20261228;
 let index=0;const scenarios=[];
 for(const design of designs)for(const baseRate of baseRates)for(const trueDifference of trueDifferences){
  scenarios.push(simulateExpandedScenario({...design,baseRate,trueDifference,margins,cohortCounts,replications,
   seed:(seed+index*104729)>>>0,attrition:options.attrition??0.15,
   itemMissingProbability:options.itemMissingProbability??0.02,
   incorrectResponseMissingIncrement:options.incorrectResponseMissingIncrement??0,
   compact23MissingIncrement:options.compact23MissingIncrement??0,
   positionEffectPerStep:options.positionEffectPerStep??-0.01,
   participantFatigueSd:options.participantFatigueSd??0.005}));
  index++;
 }
 return {schema:'BFL-compact23-expanded-recall-sensitivity/1',
  method:'Balanced incomplete-block repeated-measures simulation; participant-paired available-item estimator; content-cohort-level inference.',
  replications,seed,scenarios,
  warning:'Synthetic assumptions only. No human observations, empirical variance estimates, final sample-size justification or security claim. The available-item estimator is unbiased only under appropriate missing-at-random assumptions. The worst-case bound imputes missing Compact23 items as failures and missing Control24 items as successes, including attrited participants.'};
}

function main(){
 const args=process.argv.slice(2),value=(name,fallback)=>{const i=args.indexOf(name);return i<0?fallback:Number(args[i+1]);};
 const outIndex=args.indexOf('--out');
 const common={replications:value('--replications',1500),seed:value('--seed',20261228)};
 const result=args.includes('--missingness')
  ?runMissingnessSensitivity({...common,replications:value('--replications',1000),seed:value('--seed',20261229)})
  :runExpandedSensitivity(common);
 const json=JSON.stringify(result,null,2)+'\n';
 if(outIndex>=0){assert.ok(args[outIndex+1],'--out requires a path');writeFileSync(args[outIndex+1],json);}else process.stdout.write(json);
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href)main();
