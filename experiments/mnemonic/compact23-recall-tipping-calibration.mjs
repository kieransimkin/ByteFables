// Operating-characteristic calibration for the production pattern-mixture MI estimator.
// All data are synthetic. Oracle shifts are known only because the simulator knows
// every latent outcome; they are diagnostics, never estimable quantities in a real study.
import assert from 'node:assert/strict';
import {writeFileSync} from 'node:fs';
import {pathToFileURL} from 'node:url';
import {balancedIncompleteAssignments} from './compact23-recall-expanded.mjs';
import {analyzeRecallTippingPoint,analyzeRecallTippingPointCell} from './compact23-recall-tipping.mjs';

const CODECS=['compact23','control24'];
const DESIGN={schema:'BFL-compact23-balanced-incomplete-block/1',itemCount:8,itemsPerParticipant:8,
 participantsPerCohort:8,appearancesPerItemPerCodec:4,studySecondsPerItem:120,plannedMinutesPerParticipant:16};
export const DEFAULT_SCENARIOS=[
 {id:'mcar',label:'MCAR item missingness and random participant attrition',mechanism:'MAR',
  attrition:0.15,ineligible:0.05,itemMissing:0.02,failureIncrement:{compact23:0,control24:0},
  codecIncrement:{compact23:0,control24:0},lowAbilityAttrition:0},
 {id:'codec-dependent-mar',label:'Codec-dependent but outcome-independent item missingness',mechanism:'MAR',
  attrition:0.15,ineligible:0.05,itemMissing:0.02,failureIncrement:{compact23:0,control24:0},
  codecIncrement:{compact23:0.08,control24:0},lowAbilityAttrition:0},
 {id:'outcome-dependent-mnar',label:'Failure-dependent missingness in both codecs',mechanism:'MNAR',
  attrition:0.15,ineligible:0.05,itemMissing:0.02,failureIncrement:{compact23:0.25,control24:0.25},
  codecIncrement:{compact23:0,control24:0},lowAbilityAttrition:0},
 {id:'differential-outcome-mnar',label:'Stronger failure-dependent missingness for Compact23',mechanism:'MNAR',
  attrition:0.15,ineligible:0.05,itemMissing:0.02,failureIncrement:{compact23:0.35,control24:0.10},
  codecIncrement:{compact23:0,control24:0},lowAbilityAttrition:0},
 {id:'low-ability-attrition-mnar',label:'Participant attrition associated with low latent recall ability',mechanism:'MNAR',
  attrition:0.05,ineligible:0.05,itemMissing:0.02,failureIncrement:{compact23:0,control24:0},
  codecIncrement:{compact23:0,control24:0},lowAbilityAttrition:0.20}
];
const clamp=(x,lo,hi)=>Math.max(lo,Math.min(hi,x));
const mean=xs=>xs.length?xs.reduce((a,b)=>a+b,0)/xs.length:null;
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
const mcse=(p,n)=>Math.sqrt(p*(1-p)/n);
function rateSummary(values,target){
 const n=values.length,rate=values.filter(Boolean).length/n,se=mcse(rate,n);
 return {rate,monteCarloSE:se,monteCarlo95:[Math.max(0,rate-1.96*se),Math.min(1,rate+1.96*se)],
  nominalTarget:target,compatibleWithNominal:target>=rate-1.96*se&&target<=rate+1.96*se};
}

export function generateSyntheticReplication({cohorts=8,seed=20261231,trueDifference=-0.10,
 scenario=DEFAULT_SCENARIOS[0],baseRate=0.60,truthModel='clipped-v1'}={}){
 assert.ok(Number.isInteger(cohorts)&&cohorts>=3&&cohorts<=100);
 assert.ok(Number.isFinite(trueDifference)&&trueDifference>=-0.3&&trueDifference<=0.3);
 assert.ok(baseRate>0&&baseRate<1);
 assert.ok(['clipped-v1','exact-additive-v1'].includes(truthModel));
 const exact=truthModel==='exact-additive-v1';
 const rng=rngFor(seed),slots=[],participants=[],observations=[];
 const truth={compact23:0,control24:0},truthCounts={compact23:0,control24:0};
 const realized={compact23:0,control24:0};
 const missingParts=Object.fromEntries(CODECS.map(c=>[c,{success:0,failure:0,count:0}]));
 const observedParts=Object.fromEntries(CODECS.map(c=>[c,{success:0,failure:0,count:0}]));
 const cohortTruth=Array.from({length:cohorts},()=>({compact23:0,control24:0}));
 const cohortCounts=Array.from({length:cohorts},()=>({compact23:0,control24:0}));
 const formsByCohort=Array.from({length:cohorts},(_,cohort)=>
  balancedIncompleteAssignments(cohort,{itemCount:8,itemsPerParticipant:8}));
 let submittedSlots=0;
 for(let cohort=0;cohort<cohorts;cohort++){
  const itemEffects=Array.from({length:8},()=>normal(rng)*0.5);
  const itemTreatmentEffects=Array.from({length:8},()=>normal(rng)*0.04);
  const cohortShift=normal(rng)*0.02;
  for(const form of formsByCohort[cohort]){
   const ability=normal(rng)*0.7,personalShift=normal(rng)*0.04,fatigue=normal(rng)*0.005;
   const dropoutProbability=clamp(scenario.attrition+
    (ability< -0.5?scenario.lowAbilityAttrition:0),0,0.95);
   const dropped=rng()<dropoutProbability,eligible=!dropped&&rng()>=scenario.ineligible;
   const slotId='cal-'+cohort+'-'+form.block+'-'+form.orientation;
   const slotItems=form.items.map(x=>({id:'cohort-'+cohort+'-story-'+x.item,position:x.position+1,codec:x.codec}));
   slots.push({slot:slotId,cohort,items:slotItems});
   if(!dropped){submittedSlots++;participants.push({slot:slotId,eligible,complete:false});}
   let complete=true;
   for(const exposure of form.items){
    const codec=exposure.codec,position=exposure.position+1;
    const latentBaseline=logistic(logit(baseRate)+ability+itemEffects[exposure.item]-0.01*position+fatigue*position);
    // Exact mode keeps the baseline in [0.4,0.6] and uses bounded,
    // symmetric, mean-zero treatment heterogeneity. For |delta|<=0.3
    // the treatment probability is in [0.025,0.975] without clipping.
    const p0=exact?0.4+0.2*latentBaseline:clamp(latentBaseline,0.001,0.999);
    const heterogeneity=exact
     ?0.025*(Math.tanh(cohortShift/0.02)+Math.tanh(personalShift/0.04)+Math.tanh(itemTreatmentEffects[exposure.item]/0.04))
     :cohortShift+personalShift+itemTreatmentEffects[exposure.item];
    // Preserve the arithmetic order of the historical model exactly.
    const p1=exact?p0+trueDifference+heterogeneity
     :clamp(p0+trueDifference+cohortShift+personalShift+itemTreatmentEffects[exposure.item],0.001,0.999);
    if(exact)assert.ok(p1>=0&&p1<=1,'Exact DGP probability out of bounds');
    const p=codec==='compact23'?p1:p0;
    truth[codec]+=p;truthCounts[codec]++;
    cohortTruth[cohort][codec]+=p;cohortCounts[cohort][codec]++;
    const baseMissing=clamp(scenario.itemMissing+scenario.codecIncrement[codec],0,0.95);
    const qSuccess=baseMissing,qFailure=clamp(baseMissing+scenario.failureIncrement[codec],0,0.95);
    const y=rng()<p?1:0;
    realized[codec]+=y;
    const itemMissing=rng()<(y===1?qSuccess:qFailure);
    const forcedMissing=dropped||!eligible;
    const q1=forcedMissing?1:qSuccess,q0=forcedMissing?1:qFailure;
    missingParts[codec].success+=p*q1;
    missingParts[codec].failure+=(1-p)*q0;
    missingParts[codec].count+=p*q1+(1-p)*q0;
    observedParts[codec].success+=p*(1-q1);
    observedParts[codec].failure+=(1-p)*(1-q0);
    observedParts[codec].count+=p*(1-q1)+(1-p)*(1-q0);
    if(!dropped){
     const result=itemMissing?null:{exactWords:y===1};
     if(result===null)complete=false;
     const responseStatus=result===null?'missing':y===0&&rng()<0.08?'blank-attempt':'attempted';
     observations.push({slot:slotId,cohort,itemId:'cohort-'+cohort+'-story-'+exposure.item,
      codec,position,eligible,responseStatus,result});
    }
   }
   if(!dropped)participants[participants.length-1].complete=complete;
  }
 }
 const shiftByCodec=Object.fromEntries(CODECS.map(codec=>{
  const miss=missingParts[codec],obs=observedParts[codec];
  const missingRate=miss.count?miss.success/miss.count:null;
  const observedRate=obs.count?obs.success/obs.count:null;
  return [codec,{missingRate,observedRate,shift:missingRate===null||observedRate===null?0:missingRate-observedRate,
   missingFraction:miss.count/(miss.count+obs.count)}];
 }));
 const shift23=shiftByCodec.compact23.shift,shift24=shiftByCodec.control24.shift;
 const commonShift=(shift23+shift24)/2,differentialShift=shift23-shift24;
 const finiteCohortDelta=mean(cohortTruth.map((row,i)=>
  row.compact23/cohortCounts[i].compact23-row.control24/cohortCounts[i].control24));
 const key={schema:'BFL-compact23-recall-key/1',sourceRun:'synthetic-tipping-calibration-v1',
  ids:{compact23:'synthetic-compact23',control24:'synthetic-control24'},cohorts,design:DESIGN,slots};
 const summary={schema:'BFL-compact23-recall-summary/1',sourceRun:key.sourceRun,ids:key.ids,
  plannedSlots:slots.length,submittedSlots,missingSlots:slots.length-submittedSlots,participants,observations};
 return {key,summary,truthDifference:truth.compact23/truthCounts.compact23-truth.control24/truthCounts.control24,
  generatingDifference:trueDifference,finiteCohortDelta,
  ...(exact?{truthModel,exactPopulationDifference:trueDifference}:{}),
  realizedDifference:realized.compact23/truthCounts.compact23-realized.control24/truthCounts.control24,oracleShift:{commonShift,differentialShift,byCodec:shiftByCodec},
  missingFractionByCodec:Object.fromEntries(CODECS.map(c=>[c,1-observedParts[c].count/(missingParts[c].count+observedParts[c].count)]))};
}

function summarizeCondition(name,role,targetDifference,rows,shifts,margin){
 const lowerBounds=rows.map(x=>x.lowerBound),estimates=rows.map(x=>x.meanDifference);
 const finiteCoverage=rows.filter((x,i)=>x.lowerBound<=rows[i].finiteCohortDelta).length/rows.length;
 const generatingCoverage=rows.filter(x=>x.lowerBound<=targetDifference).length/rows.length;
 const declaration=rows.filter(x=>x.nonInferiority).length/rows.length;
 const boundary=Math.abs(targetDifference+margin)<1e-12;
 const rate=boundary?rateSummary(rows.map(x=>x.nonInferiority),0.05):null;
 return {name,role,targetDifference,replications:rows.length,
  nonInferiorityDeclarationRate:declaration,
  ...(boundary?{falseNonInferiorityRate:declaration,
   falseNonInferiorityMonteCarloSE:rate.monteCarloSE,
   falseNonInferiorityMonteCarlo95:rate.monteCarlo95,
   compatibleWithNominalFivePercent:rate.compatibleWithNominal}:{}),
  lowerBoundCoverageOfGeneratingParameter:generatingCoverage,
  lowerBoundCoverageOfFiniteCohortExpectedContrast:finiteCoverage,
  coverageMonteCarloSE:mcse(generatingCoverage,rows.length),
  finiteCohortCoverageMonteCarloSE:mcse(finiteCoverage,rows.length),
  meanEstimate:mean(estimates),meanBiasAgainstGeneratingParameter:mean(estimates)-targetDifference,
  meanFiniteCohortExpectedContrast:mean(rows.map(x=>x.finiteCohortDelta)),
  meanStandardError:mean(rows.map(x=>x.standardError)),meanLowerBound:mean(lowerBounds),
  meanOracleCommonShift:mean(shifts.map(x=>x.commonShift)),
  meanOracleDifferentialShift:mean(shifts.map(x=>x.differentialShift))};
}

export function runTippingCalibration(options={}){
 const cfg={cohorts:48,replications:250,imputations:30,seed:20261231,margin:0.10,
  priorStrength:2,baseRate:0.60,...options};
 assert.ok(Number.isInteger(cfg.replications)&&cfg.replications>=100&&cfg.replications<=10000);
 assert.ok(Number.isInteger(cfg.imputations)&&cfg.imputations>=20&&cfg.imputations<=2000);
 assert.ok(Number.isInteger(cfg.seed)&&cfg.seed>=0&&cfg.seed<=0xffffffff);
 assert.ok(Number.isFinite(cfg.margin)&&cfg.margin>0&&cfg.margin<0.5);
 assert.ok(Number.isFinite(cfg.priorStrength)&&cfg.priorStrength>0&&cfg.priorStrength<=100);
 assert.ok(Number.isInteger(cfg.cohorts)&&cfg.cohorts>=3&&cfg.cohorts<=100);
 const results=[];
 for(let scenarioIndex=0;scenarioIndex<DEFAULT_SCENARIOS.length;scenarioIndex++){
  const scenario=DEFAULT_SCENARIOS[scenarioIndex],conditions=new Map();
  const truthLevels=[-cfg.margin,-cfg.margin/2];
  for(let truthIndex=0;truthIndex<truthLevels.length;truthIndex++){
   const target=truthLevels[truthIndex],zeroRows=[],oracleRows=[],zeroShifts=[],oracleShifts=[];
   for(let rep=0;rep<cfg.replications;rep++){
    const dataSeed=(cfg.seed+scenarioIndex*2000003+rep*101)>>>0;
    const generated=generateSyntheticReplication({cohorts:cfg.cohorts,seed:dataSeed,
     trueDifference:target,scenario,baseRate:cfg.baseRate});
    const analysisSeed=(cfg.seed+scenarioIndex*1000003+truthIndex*30011+rep*37)>>>0;
    const commonOptions={margin:cfg.margin,alpha:0.05,imputations:cfg.imputations,
     seed:analysisSeed,priorStrength:cfg.priorStrength};
    const zero=analyzeRecallTippingPointCell(generated.key,generated.summary,
     {commonShift:0,differentialShift:0},commonOptions);
    zeroRows.push({...zero,finiteCohortDelta:generated.finiteCohortDelta});
    zeroShifts.push({...generated.oracleShift,missingFractionByCodec:generated.missingFractionByCodec});
    if(scenario.mechanism==='MNAR'){
     const oracle=analyzeRecallTippingPointCell(generated.key,generated.summary,
      {commonShift:generated.oracleShift.commonShift,differentialShift:generated.oracleShift.differentialShift},
      commonOptions);
     oracleRows.push({...oracle,finiteCohortDelta:generated.finiteCohortDelta});
     oracleShifts.push({...generated.oracleShift,missingFractionByCodec:generated.missingFractionByCodec});
    }
   }
   conditions.set(target,{zeroRows,oracleRows,zeroShifts,oracleShifts});
  }
  const boundary=conditions.get(-cfg.margin),interior=conditions.get(-cfg.margin/2);
  const rows=[
   summarizeCondition('boundary-zero-shift','zero-shift reference; MAR calibration for MAR scenarios and misspecified stress for MNAR',
    -cfg.margin,boundary.zeroRows,boundary.zeroShifts,cfg.margin)
  ];
  if(scenario.mechanism==='MAR'){
   rows.push(summarizeCondition('interior-zero-shift','one-sided lower-bound coverage and non-inferiority power',
    -cfg.margin/2,interior.zeroRows,interior.zeroShifts,cfg.margin));
  }else{
   rows.push(summarizeCondition('boundary-oracle-shift','oracle-shift calibration; not estimable from real data',
    -cfg.margin,boundary.oracleRows,boundary.oracleShifts,cfg.margin));
   rows.push(summarizeCondition('interior-zero-shift','misspecified-MAR coverage stress test',
    -cfg.margin/2,interior.zeroRows,interior.zeroShifts,cfg.margin));
   rows.push(summarizeCondition('interior-oracle-shift','oracle-shift lower-bound coverage; not estimable from real data',
    -cfg.margin/2,interior.oracleRows,interior.oracleShifts,cfg.margin));
  }
  const missingFractionByCodec=Object.fromEntries(CODECS.map(codec=>
   [codec,mean(boundary.zeroShifts.map(x=>x.missingFractionByCodec[codec]))]));
  results.push({scenario:scenario.id,label:scenario.label,mechanism:scenario.mechanism,
   missingFractionByCodec,conditions:rows});
 }
 const differentialScenario=DEFAULT_SCENARIOS.find(x=>x.id==='differential-outcome-mnar');
 const gridSeed=(cfg.seed+3*2000003)>>>0;
 const gridData=generateSyntheticReplication({cohorts:cfg.cohorts,seed:gridSeed,
  trueDifference:-cfg.margin,scenario:differentialScenario,baseRate:cfg.baseRate});
 const gridAnalysisSeed=(cfg.seed+3*1000003)>>>0;
 const gridReport=analyzeRecallTippingPoint(gridData.key,gridData.summary,{
  margin:cfg.margin,alpha:0.05,imputations:cfg.imputations,seed:gridAnalysisSeed,
  priorStrength:cfg.priorStrength,
  commonShifts:[-0.30,-0.20,-0.10,0],
  differentialShifts:[-0.50,-0.40,-0.30,-0.20,-0.10,0,0.10,0.20,0.30,0.40,0.50]});
 const nearestOracleCell=gridReport.sensitivityGrid.reduce((best,cell)=>{
  const distance=Math.abs(cell.commonMissingShift-gridData.oracleShift.commonShift)+
   Math.abs(cell.differentialMissingShift-gridData.oracleShift.differentialShift);
  return !best||distance<best.distance?{distance,cell}:best;
 },null);
 const fullGridDiagnostic={scenario:'differential-outcome-mnar',seed:gridSeed,
  trueDifference:-cfg.margin,oracleShift:gridData.oracleShift,
  marReference:{meanDifference:gridReport.marReference.meanDifference,
   lowerBound:gridReport.marReference.lowerBound,nonInferiority:gridReport.marReference.nonInferiority},
  nearestOracleGridCell:nearestOracleCell?{commonMissingShift:nearestOracleCell.cell.commonMissingShift,
   differentialMissingShift:nearestOracleCell.cell.differentialMissingShift,
   meanDifference:nearestOracleCell.cell.meanDifference,lowerBound:nearestOracleCell.cell.lowerBound,
   nonInferiority:nearestOracleCell.cell.nonInferiority}:null,
  sensitivityDiagnostics:gridReport.sensitivityDiagnostics,tippingPoints:gridReport.tippingPoints,
  sensitivityGrid:gridReport.sensitivityGrid.map(x=>({commonMissingShift:x.commonMissingShift,
   differentialMissingShift:x.differentialMissingShift,meanDifference:x.meanDifference,
   lowerBound:x.lowerBound,nonInferiority:x.nonInferiority}))};
 return {schema:'BFL-compact23-recall-tipping-calibration/1',status:'synthetic-exploratory-calibration',
  method:'Repeated synthetic trials call the production analyzeRecallTippingPointCell implementation.',
  design:{cohorts:cfg.cohorts,participantsPerCohort:8,participants:cfg.cohorts*8,
   storyBank:8,storiesPerParticipant:8,itemsPerCodecPerParticipant:4,minutesPerParticipant:16},
  settings:{replications:cfg.replications,imputations:cfg.imputations,seed:cfg.seed,
   margin:cfg.margin,alphaOneSided:0.05,priorStrength:cfg.priorStrength,baseRate:cfg.baseRate},
  scenarios:results,
  fullGridDiagnostic,
  interpretation:{marExpectation:'For MCAR and codec-dependent MAR, the zero-shift false non-inferiority rate should be compatible with 5% and one-sided lower-bound coverage should be compatible with 95%, allowing for Monte Carlo error.',
   mnarExpectation:'Zero-shift results are deliberately misspecified stress tests. Oracle-shift results use the simulator-known marginal difference between missing and observed outcomes; this is not observable in a real study and tests whether the additive shift parameterisation can recover calibration when supplied the truth.',
   decision:'This run is exploratory calibration, not independent statistical validation, not a final sample-size justification and not evidence from human participants. Report Monte Carlo uncertainty and do not promote the protocol to preregistration on this evidence alone.'},
  warning:'Synthetic data only. No human observations, recruitment or participant records are created. The oracle missingness shift uses complete simulated truth and cannot be estimated from real missing outcomes.'};
}

function main(){
 const args=process.argv.slice(2);
 const value=(name,fallback)=>{const i=args.indexOf(name);return i<0?fallback:Number(args[i+1]);};
 const cfg={replications:value('--replications',250),imputations:value('--imputations',30),
  cohorts:value('--cohorts',48),seed:value('--seed',20261231),margin:value('--margin',0.10),
  priorStrength:value('--prior-strength',2),baseRate:value('--base-rate',0.60)};
 const report=runTippingCalibration(cfg),json=JSON.stringify(report,null,2)+'\n';
 const out=args.indexOf('--out');
 if(out>=0){assert.ok(args[out+1],'--out requires a path');writeFileSync(args[out+1],json);}
 else process.stdout.write(json);
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href)main();
