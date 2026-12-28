// Fixed-sample lower confidence limits for independent variables in [-1,1].
// Both methods target the arithmetic mean of their expectations; identical
// distributions are not required. No post-hoc choice of nominal-alpha methods.
import assert from 'node:assert/strict';
const mean=xs=>xs.reduce((a,b)=>a+b,0)/xs.length;
function validate(values,alpha){
 assert.ok(Array.isArray(values)&&values.length>0&&values.every(x=>Number.isFinite(x)&&x>=-1&&x<=1));
 assert.ok(Number.isFinite(alpha)&&alpha>0&&alpha<1);
}
function kl(p,q){
 if(p===q)return 0;
 if(q===0||q===1)return Infinity;
 return (p===0?0:p*Math.log(p/q))+(p===1?0:(1-p)*Math.log((1-p)/(1-q)));
}
function invert(p,reject){
 if(p===0)return 0;
 let lo=0,hi=p;
 // Return the rejected side of the root, conservatively rounded.
 for(let i=0;i<64;i++){
  const mid=(lo+hi)/2;
  if(mid===lo||mid===hi)break;
  if(reject(mid))lo=mid;
  else hi=mid;
 }
 return lo;
}
export function klLowerBound(values,alpha=0.05){
 validate(values,alpha);
 const p=mean(values.map(x=>(x+1)/2));
 const threshold=Math.log(1/alpha)/values.length;
 return 2*invert(p,q=>kl(p,q)>threshold)-1;
}
// Equal-weight mixture of fixed, nonnegative affine bets. For each fraction
// f, E product(1-f+f*X_i/q) <= (1-f+f*mean(E X_i)/q)^n <= 1
// under the composite null. The mixture therefore obeys Markov's inequality.
// All fractions and weights are fixed independently of the observed data.
export const BET_FRACTIONS=Object.freeze([0.05,0.1,0.2,0.35,0.5,0.65,0.8,0.95]);
export function mixtureLowerBound(values,alpha=0.05){
 validate(values,alpha);
 const x=values.map(v=>(v+1)/2),p=mean(x);
 const threshold=Math.log(1/alpha);
 const rejected=q=>{
  const logs=BET_FRACTIONS.map(f=>x.reduce((s,v)=>s+Math.log1p(f*(v/q-1)),0));
  const m=Math.max(...logs);
  if(m===Infinity)return true;
  const logMixture=m+Math.log(mean(logs.map(v=>Math.exp(v-m))));
  return logMixture>threshold;
 };
 return 2*invert(p,rejected)-1;
}
export function boundedConfidenceAlternatives(values,{alpha=0.05,margin=0.10}={}){
 validate(values,alpha);
 assert.ok(Number.isFinite(margin)&&margin>0&&margin<0.5);
 const result=(method,lowerConfidenceBound)=>({method,lowerConfidenceBound,nonInferiority:lowerConfidenceBound>-margin});
 return {
  kl:result('One-sided bounded-variable Chernoff KL inversion',klLowerBound(values,alpha)),
  mixture:result('One-sided fixed affine-bet mixture inversion',mixtureLowerBound(values,alpha)),
  warning:'Each method is individually valid at the stated alpha under independent bounded cohorts. Do not select the largest bound after inspecting the data without multiplicity control.'
 };
}
