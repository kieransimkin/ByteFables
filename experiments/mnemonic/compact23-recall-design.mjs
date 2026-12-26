// Monte Carlo sensitivity analysis for the counterbalanced Compact23 recall design.
// Synthetic outcomes only: this is planning evidence, never human-study data.
import assert from 'node:assert/strict';
import {writeFileSync} from 'node:fs';
import {pathToFileURL} from 'node:url';
import {assignments} from './compact23-recall.mjs';

const DEFAULT_COHORTS=[4,8,12,16,24,32];
const DEFAULT_MARGINS=[0.05,0.10,0.15];
const BASE_RATES=[0.4,0.6,0.8];
const TRUE_DIFFERENCES=[-0.15,-0.10,-0.05,0];
const clamp=(x,lo,hi)=>Math.max(lo,Math.min(hi,x));
const mean=xs=>xs.reduce((a,b)=>a+b,0)/xs.length;
const logit=p=>Math.log(p/(1-p));
const logistic=x=>1/(1+Math.exp(-x));

function rngFor(seed){
 let state=seed>>>0;
 if(state===0)state=0x9e3779b9;
 return ()=>{state^=state<<13;state^=state>>>17;state^=state<<5;return (state>>>0)/4294967296;};
}
function normal(rng){
 const u=Math.max(Number.MIN_VALUE,1-rng()),v=1-rng();
 return Math.sqrt(-2*Math.log(u))*Math.cos(2*Math.PI*v);
}
function logGamma(z){
 const c=[676.5203681218851,-1259.1392167224028,771.3234287776531,-176.6150291621406,12.507343278686905,-0.13857109526572012,9.984369578019572e-6,1.5056327351493116e-7];
 if(z<0.5)return Math.log(Math.PI)-Math.log(Math.sin(Math.PI*z))-logGamma(1-z);
 z-=1;let x=0.99999999999980993;
 for(let i=0;i<c.length;i++)x+=c[i]/(z+i+1);
 const t=z+c.length-0.5;
 return 0.5*Math.log(2*Math.PI)+(z+0.5)*Math.log(t)-t+Math.log(x);
}
function betaFraction(a,b,x){
 const fp=1e-300,qab=a+b,qap=a+1,qam=a-1;
 let c=1,d=1-qab*x/qap;if(Math.abs(d)<fp)d=fp;d=1/d;
 let h=d;
 for(let m=1;m<=300;m++){
  const m2=2*m;
  let aa=m*(b-m)*x/((qam+m2)*(a+m2));
  d=1+aa*d;if(Math.abs(d)<fp)d=fp;c=1+aa/c;if(Math.abs(c)<fp)c=fp;d=1/d;h*=d*c;
  aa=-(a+m)*(qab+m)*x/((a+m2)*(qap+m2));
  d=1+aa*d;if(Math.abs(d)<fp)d=fp;c=1+aa/c;if(Math.abs(c)<fp)c=fp;d=1/d;
  const delta=d*c;h*=delta;
  if(Math.abs(delta-1)<3e-14)break;
 }
 return h;
}
function regularizedBeta(x,a,b){
 if(x<=0)return 0;if(x>=1)return 1;
 const bt=Math.exp(logGamma(a+b)-logGamma(a)-logGamma(b)+a*Math.log(x)+b*Math.log1p(-x));
 if(x<(a+1)/(a+b+2))return bt*betaFraction(a,b,x)/a;
 return 1-bt*betaFraction(b,a,1-x)/b;
}
export function studentTCdf(t,df){
 assert.ok(Number.isFinite(t)&&Number.isInteger(df)&&df>0);
 if(t===0)return 0.5;
 const x=df/(df+t*t),ib=regularizedBeta(x,df/2,0.5);
 return t>0?1-0.5*ib:0.5*ib;
}
export function studentTQuantile(p,df){
 assert.ok(p>0.5&&p<1&&Number.isInteger(df)&&df>0);
 let lo=0,hi=1024;
 for(let i=0;i<100;i++){
  const mid=(lo+hi)/2;
  if(studentTCdf(mid,df)<p)lo=mid;else hi=mid;
 }
 return (lo+hi)/2;
}
function summarizeCohorts(deltas,margins,alpha){
 const usable=deltas.filter(Number.isFinite);
 if(usable.length<3)return margins.map(m=>({margin:m,lowerBound:null,meanDifference:null,cohorts:usable.length,nonInferiority:false}));
 const avg=mean(usable),variance=usable.reduce((s,x)=>s+(x-avg)**2,0)/(usable.length-1);
 const sd=Math.sqrt(variance),critical=studentTQuantile(1-alpha,usable.length-1);
 const lower=avg-critical*sd/Math.sqrt(usable.length);
 return margins.map(m=>({margin:m,lowerBound:lower,meanDifference:avg,cohorts:usable.length,nonInferiority:lower>-m}));
}
export function simulateScenario(options={}){
 const cfg={baseRate:0.6,trueDifference:0,margins:DEFAULT_MARGINS,cohortCounts:DEFAULT_COHORTS,
  replications:3000,seed:20261226,alpha:0.05,attrition:0.15,itemMissingProbability:0.02,
  participantLogitSd:0.7,itemLogitSd:0.5,participantTreatmentSd:0.04,itemTreatmentSd:0.04,cohortTreatmentSd:0.02,...options};
 assert.ok(cfg.baseRate>0&&cfg.baseRate<1);
 assert.ok(Number.isFinite(cfg.trueDifference)&&cfg.trueDifference>=-0.3&&cfg.trueDifference<=0.3);
 assert.ok(cfg.margins.length>0&&cfg.margins.every(x=>x>0&&x<0.5));
 assert.ok(cfg.cohortCounts.length>0&&cfg.cohortCounts.every((x,i)=>Number.isInteger(x)&&x>=4&&(i===0||x>cfg.cohortCounts[i-1])));
 assert.ok(Number.isInteger(cfg.replications)&&cfg.replications>=100);
 assert.ok(Number.isInteger(cfg.seed)&&cfg.seed>=0&&cfg.seed<=0xffffffff);
 for(const k of ['attrition','itemMissingProbability'])assert.ok(cfg[k]>=0&&cfg[k]<1);
 for(const k of ['participantLogitSd','itemLogitSd','participantTreatmentSd','itemTreatmentSd','cohortTreatmentSd'])assert.ok(cfg[k]>=0);
 assert.ok(cfg.alpha>0&&cfg.alpha<0.2);
 const rng=rngFor(cfg.seed),maxC=Math.max(...cfg.cohortCounts);
 const targets=new Set(cfg.cohortCounts),stats=new Map();
 const formsByCohort=Array.from({length:maxC},(_,cohort)=>assignments(cohort));
 for(const n of cfg.cohortCounts)stats.set(n,{successes:cfg.margins.map(()=>0),meanDelta:0,complete:0});
 for(let rep=0;rep<cfg.replications;rep++){
  const deltas=[];
  let completeTotal=0;
  for(let cohort=0;cohort<maxC;cohort++){
   const itemEffects=Array.from({length:4},()=>normal(rng)*cfg.itemLogitSd);
   const cohortShift=normal(rng)*cfg.cohortTreatmentSd;
   const itemTreatmentEffects=Array.from({length:4},()=>normal(rng)*cfg.itemTreatmentSd);
   const paired=[];
   for(const form of formsByCohort[cohort]){
    if(rng()<cfg.attrition)continue;
    const ability=normal(rng)*cfg.participantLogitSd;
    const personalShift=normal(rng)*cfg.participantTreatmentSd;
    let compact=0,control=0,complete=true;
    for(const exposure of form.items){
     if(rng()<cfg.itemMissingProbability){complete=false;continue;}
     const p0=logistic(logit(cfg.baseRate)+ability+itemEffects[exposure.item]);
     const p1=clamp(p0+cfg.trueDifference+cohortShift+personalShift+itemTreatmentEffects[exposure.item],0.001,0.999);
     const recalled=rng()<(exposure.codec==='compact23'?p1:p0)?1:0;
     if(exposure.codec==='compact23')compact+=recalled;else control+=recalled;
    }
    if(complete)paired.push(compact/2-control/2);
   }
   deltas.push(paired.length?mean(paired):null);
   completeTotal+=paired.length;
   const n=cohort+1;
   if(targets.has(n)){
    const result=summarizeCohorts(deltas,cfg.margins,cfg.alpha),row=stats.get(n);
    result.forEach((r,i)=>{if(r.nonInferiority)row.successes[i]++;});
    const usable=deltas.filter(Number.isFinite);
    row.meanDelta+=usable.length?mean(usable):0;
    row.complete+=completeTotal;
   }
  }
 }
 return {baseRate:cfg.baseRate,trueDifference:cfg.trueDifference,replications:cfg.replications,seed:cfg.seed,
  assumptions:{alphaOneSided:cfg.alpha,attrition:cfg.attrition,itemMissingProbability:cfg.itemMissingProbability,
   participantLogitSd:cfg.participantLogitSd,itemLogitSd:cfg.itemLogitSd,
   participantTreatmentSd:cfg.participantTreatmentSd,itemTreatmentSd:cfg.itemTreatmentSd,cohortTreatmentSd:cfg.cohortTreatmentSd,
   participantsPerCohort:8,itemsPerCohort:4,itemsPerParticipant:4,storiesPerCodecPerParticipant:2,
   completeCaseRule:'participant must be eligible and attempt all four assigned stories'},
  results:cfg.cohortCounts.map(n=>{
   const row=stats.get(n),meanDelta=row.meanDelta/cfg.replications,meanComplete=row.complete/cfg.replications;
   return {cohorts:n,plannedParticipants:n*8,distinctSyntheticStories:n*4,plannedStoryExposures:n*32,
    meanCompletePairs:meanComplete,meanCompletePairsPerCohort:meanComplete/n,
    meanCohortDifference:meanDelta,
    margins:cfg.margins.map((margin,i)=>({margin,power:row.successes[i]/cfg.replications,
     monteCarloSE:Math.sqrt((row.successes[i]/cfg.replications)*(1-row.successes[i]/cfg.replications)/cfg.replications)}))};
  })};
}
export function runSensitivity(options={}){
 const replications=options.replications??3000,seed=options.seed??20261226;
 const baseRates=options.baseRates??BASE_RATES,differences=options.trueDifferences??TRUE_DIFFERENCES;
 const margins=options.margins??DEFAULT_MARGINS,cohortCounts=options.cohortCounts??DEFAULT_COHORTS;
 let index=0;
 const scenarios=[];
 for(const baseRate of baseRates)for(const trueDifference of differences){
  scenarios.push(simulateScenario({baseRate,trueDifference,margins,cohortCounts,replications,seed:(seed+index*104729)>>>0,
   attrition:options.attrition??0.15,itemMissingProbability:options.itemMissingProbability??0.02,
   participantLogitSd:options.participantLogitSd??0.7,itemLogitSd:options.itemLogitSd??0.5,
   participantTreatmentSd:options.participantTreatmentSd??0.04,itemTreatmentSd:options.itemTreatmentSd??0.04,cohortTreatmentSd:options.cohortTreatmentSd??0.02,
   alpha:options.alpha??0.05}));
  index++;
 }
 return {schema:'BFL-compact23-recall-design-sensitivity/1',method:'Monte Carlo cluster-level non-inferiority sensitivity analysis',
  replications,seed,scenarios,warning:'Synthetic assumptions only. Not human data, an empirical variance estimate, a final sample-size justification, or a security result. Choose the non-inferiority margin before recruitment and obtain appropriate ethics review.'};
}
function main(){
 const args=process.argv.slice(2),value=(name,fallback)=>{const i=args.indexOf(name);return i<0?fallback:Number(args[i+1]);};
 const list=(name)=>{const i=args.indexOf(name);return i<0?undefined:args[i+1].split(',').map(Number);};
 const replications=value('--replications',3000),seed=value('--seed',20261226),outIndex=args.indexOf('--out');
 const result=runSensitivity({replications,seed,cohortCounts:list('--cohorts'),baseRates:list('--base-rates'),
  trueDifferences:list('--true-differences'),margins:list('--margins')});
 const json=JSON.stringify(result,null,2)+'\n';
 if(outIndex>=0){assert.ok(args[outIndex+1],'--out requires a path');writeFileSync(args[outIndex+1],json);}else process.stdout.write(json);
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href)main();
