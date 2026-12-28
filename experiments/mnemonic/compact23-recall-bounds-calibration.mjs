// Paired Monte Carlo comparison of bounded-outcome confidence limits.
// Synthetic data only; realized full-data truth is used for diagnostics only.
import assert from 'node:assert/strict';
import {writeFileSync} from 'node:fs';
import {pathToFileURL} from 'node:url';
import {generateSyntheticReplication,DEFAULT_SCENARIOS} from './compact23-recall-tipping-calibration.mjs';
import {analyzeRecallAllAssignedBounds} from './compact23-recall-tipping.mjs';
import {monteCarloWilsonInterval,precisionStreamSeeds} from './compact23-recall-mi-sample-size-envelope.mjs';
const mean=xs=>xs.reduce((a,b)=>a+b,0)/xs.length;
export const BOUNDS_SCENARIOS=[
 ...DEFAULT_SCENARIOS,
 {...DEFAULT_SCENARIOS[0],id:'low-missingness',label:'Low random attrition and item missingness',attrition:0.01,ineligible:0.01,itemMissing:0.01},
 {...DEFAULT_SCENARIOS[0],id:'complete-data',label:'No missing outcomes',attrition:0,ineligible:0,itemMissing:0}
];
const METHODS=['hoeffding','kl','mixture'];
const rate=xs=>{
 const n=xs.length,events=xs.filter(Boolean).length,p=events/n;
 return {events,replications:n,rate:p,monteCarlo95:monteCarloWilsonInterval(p,n)};
};
export function runBoundsCalibration(options={}){
 const cfg={cohortCounts:[48,96],margins:[0.05,0.10,0.15],replications:1000,seed:20270101,
  alpha:0.05,baseRate:0.60,scenarios:BOUNDS_SCENARIOS,truthModel:'clipped-v1',...options};
 assert.ok(Array.isArray(cfg.cohortCounts)&&cfg.cohortCounts.length&&cfg.cohortCounts.every((x,i)=>Number.isInteger(x)&&x>=3&&x<=100&&(!i||x>cfg.cohortCounts[i-1])));
 assert.ok(Array.isArray(cfg.margins)&&cfg.margins.length&&cfg.margins.every((x,i)=>Number.isFinite(x)&&x>0&&x<=0.30&&(!i||x>cfg.margins[i-1])));
 assert.ok(Number.isInteger(cfg.replications)&&cfg.replications>=100&&cfg.replications<=10000);
 assert.ok(Number.isInteger(cfg.seed)&&cfg.seed>=0&&cfg.seed<=0xffffffff);
 assert.ok(cfg.alpha>0&&cfg.alpha<0.2&&cfg.baseRate>0&&cfg.baseRate<1);
 assert.ok(['clipped-v1','exact-additive-v1'].includes(cfg.truthModel));
 const exact=cfg.truthModel==='exact-additive-v1';
 assert.ok(Array.isArray(cfg.scenarios)&&cfg.scenarios.length&&new Set(cfg.scenarios.map(s=>s.id)).size===cfg.scenarios.length);
 const results=[];
 let cell=0;
 for(const cohorts of cfg.cohortCounts)for(const margin of cfg.margins)for(const scenario of cfg.scenarios){
  const conditions=[];
  for(const [kind,target] of [['boundary',-margin],['interior',-margin/2],['no-loss',0]]){
   const rows=[];
   for(let rep=0;rep<cfg.replications;rep++){
    const {dataSeed}=precisionStreamSeeds({seed:cfg.seed,cell,rep});
    const generated=generateSyntheticReplication({cohorts,seed:dataSeed,trueDifference:target,scenario,baseRate:cfg.baseRate,truthModel:cfg.truthModel});
    if(exact)assert.equal(generated.exactPopulationDifference,target);
    const b=analyzeRecallAllAssignedBounds(generated.key,generated.summary,{alpha:cfg.alpha,margin});
    const interval=b.identificationInterval;
    assert.ok(interval.lower<=generated.realizedDifference+1e-12&&interval.upper>=generated.realizedDifference-1e-12,'Sharp interval failed to contain realized complete-data truth');
    const methods={hoeffding:b.confidence,kl:b.confidenceAlternatives.kl,mixture:b.confidenceAlternatives.mixture};
    rows.push({interval,truth:generated.realizedDifference,finiteExpected:generated.finiteCohortDelta,methods});
   }
   cell++;
   const methods=Object.fromEntries(METHODS.map(method=>[method,{
    declaration:rate(rows.map(r=>r.methods[method].nonInferiority)),
    coverageOfNominalGeneratingParameter:rate(rows.map(r=>r.methods[method].lowerConfidenceBound<=target)),
    ...(exact?{coverageOfExactPopulationContrast:rate(rows.map(r=>r.methods[method].lowerConfidenceBound<=target))}:{}),
    coverageOfFiniteCohortExpectedContrast:rate(rows.map(r=>r.methods[method].lowerConfidenceBound<=r.finiteExpected)),
    meanLowerConfidenceBound:mean(rows.map(r=>r.methods[method].lowerConfidenceBound)),
    meanConfidencePenalty:mean(rows.map(r=>r.interval.lower-r.methods[method].lowerConfidenceBound))
   }]));
   conditions.push({kind,nominalDifference:target,...(exact?{exactPopulationDifference:target}:{}),identificationInterval:{
    meanLower:mean(rows.map(r=>r.interval.lower)),meanUpper:mean(rows.map(r=>r.interval.upper)),
    meanWidth:mean(rows.map(r=>r.interval.width)),realizedTruthContainment:rate(rows.map(r=>r.interval.lower<=r.truth+1e-12&&r.interval.upper>=r.truth-1e-12)),
    meanRealizedTruth:mean(rows.map(r=>r.truth)),meanFiniteExpectedContrast:mean(rows.map(r=>r.finiteExpected))
   },methods});
  }
  results.push({cohorts,plannedParticipants:cohorts*8,margin,scenario:scenario.id,conditions});
 }
 return {schema:'BFL-compact23-all-assigned-bounds-calibration/1',status:'synthetic-exploratory-calibration',
  settings:{cohortCounts:cfg.cohortCounts,margins:cfg.margins,replications:cfg.replications,seed:cfg.seed,alpha:cfg.alpha,baseRate:cfg.baseRate,truthModel:cfg.truthModel,scenarioIds:cfg.scenarios.map(s=>s.id)},
  results,
  interpretation:{paired:'All three confidence methods use the same synthetic trial and same sharp lower endpoint. No post-hoc best bound or combined declaration is reported.',
   truth:exact?'Exact additive model: balanced position assignments and symmetric mean-zero treatment effects make the nominal shift the exact population contrast. The baseline probability range is narrowed, so this is a separate qualification model, not a replacement of the original. Realized complete-data containment is checked separately.':
    'Realized complete-data contrast must lie inside the sharp interval on every trial. Population confidence bounds instead target the expected contrast across independent cohorts. The nominal generating difference can differ from the expected contrast because probabilities are clipped; finite-cohort expected contrast coverage is diagnostic, not the formal population target.',
   decision:exact?'Boundary declarations test the exact population null in this synthetic model; finite Monte Carlo uncertainty remains. No human observations, margin or sample size selected. Compare methods individually; do not select one using these data alone.':'Boundary declaration rates relative to the nominal shift are exploratory. No human observations, margin or sample size selected. Compare methods individually; do not select one using these data alone.'}};
}
function main(){
 const args=process.argv.slice(2);
 const get=(flag,fallback)=>{const i=args.indexOf(flag);if(i<0)return fallback;assert.ok(args[i+1]);return args[i+1];};
 const numbers=(flag,fallback)=>get(flag,fallback).split(',').map(Number);
 const report=runBoundsCalibration({cohortCounts:numbers('--cohorts','48,96'),margins:numbers('--margins','0.05,0.10,0.15'),
  replications:Number(get('--replications','1000')),seed:Number(get('--seed','20270101')),truthModel:get('--truth-model','clipped-v1')});
 const json=JSON.stringify(report,null,2)+'\n',out=get('--out',null);
 if(out)writeFileSync(out,json);else process.stdout.write(json);
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href)main();
