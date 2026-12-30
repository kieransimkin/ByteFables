// Factorial comparison of coherence tolerance and target aggregation.
import assert from 'node:assert/strict';
import {validateDevelopment, WIDTHS, DEVELOPMENT, ASSESSMENT, HEADS, COUNTS,
 GENERATIONS, PROPOSALS} from './objective-evolution.mjs';
export {WIDTHS, DEVELOPMENT, ASSESSMENT, HEADS, COUNTS, GENERATIONS, PROPOSALS};
export const DOMAIN='BFL-glimmerfable-objective-aggregation/1';
export const SEEDS=Object.freeze([0x4d464a01,0x4d464a02]);
export const MAX_TARGET_LOSS=.02;
export const ARMS=Object.freeze(['absurd','diligent'].flatMap(goal=>
 [0,.02].flatMap(tolerance=>['worst','mean'].map(aggregation=>Object.freeze({
 id:goal+'-'+(tolerance?'bounded':'strict')+'-'+aggregation,goal,tolerance,aggregation
 })))));
export function fixtures(seed,split,hash){
 assert.ok(SEEDS.includes(seed)&&Object.hasOwn(COUNTS,split));
 return WIDTHS.flatMap(w=>Array.from({length:COUNTS[split]},(_,i)=>{
  const k=DOMAIN+':'+seed+':'+split+':'+w+':'+i;
  return (hash(k)+hash(k+':extra')).slice(0,w*2);
 }));
}
export function objective(row,reference,arm){
 assert.ok(ARMS.includes(arm));
 validateDevelopment(row.development);validateDevelopment(reference.development);
 const delta=goal=>DEVELOPMENT.flatMap(p=>WIDTHS.map(w=>row.development[p][w][goal]-reference.development[p][w][goal]));
 const ds=delta(arm.goal),cs=delta('coherent');
 const worst=Math.min(...ds),mean=ds.reduce((a,b)=>a+b,0)/ds.length;
 const worstCoherence=Math.min(...cs);
 return {eligible:worstCoherence>=-arm.tolerance&&worst>=-MAX_TARGET_LOSS,
  worst,mean,worstCoherence,targetDeltas:ds,coherenceDeltas:cs};
}
export function choose(rows,reference,arm){
 assert.ok(rows.length&&rows[0].id===reference.id&&rows.every(r=>r.status==='qualified'));
 const order=arm.aggregation==='mean'?['mean','worst']:['worst','mean'];
 let best=reference,b=objective(reference,reference,arm);
 for(const row of rows){
  const a=objective(row,reference,arm);
  if(a.eligible&&(a[order[0]]>b[order[0]]||(a[order[0]]===b[order[0]]&&a[order[1]]>b[order[1]]))){
   best=row;b=a;
  }
 }
 return best;
}
export function evolve({arm,reference,propose,evaluate}){
 assert.ok(ARMS.includes(arm));
 let incumbent=reference;
 const history=[];
 for(let generation=1;generation<=GENERATIONS;generation++){
  const parent=incumbent,attempts=[],eligible=[reference,...(parent.id===reference.id?[]:[parent])];
  for(let slot=0;slot<PROPOSALS;slot++){
   const proposal=propose(parent,generation,slot),row=evaluate(proposal);
   assert.ok(['qualified','rejected','no-op'].includes(row.status));
   attempts.push({slot,id:row.id,status:row.status,reason:row.reason??null,
    proposal:proposal.receipt,...(row.status==='qualified'?{development:row.development,certificate:row.certificate,validation:row.validation,objective:objective(row,reference,arm)}:{})});
   if(row.status==='qualified'&&!eligible.some(x=>x.id===row.id))eligible.push(row);
  }
  incumbent=choose(eligible,reference,arm);
  history.push({generation,parentId:parent.id,attempts,selectedId:incumbent.id,
   objective:objective(incumbent,reference,arm)});
 }
 return {arm,history,final:incumbent};
}

export const METRICS=Object.freeze([...HEADS,'recallDistinctiveness','semanticDistinctiveness']);
const avg=xs=>xs.reduce((a,b)=>a+b,0)/xs.length;
export function summarize(runs){
 assert.deepEqual(runs.map(r=>r.seed),SEEDS);
 for(const run of runs){
  assert.deepEqual(run.arms.map(a=>a.arm),ARMS);
  for(const a of run.arms)for(const p of ASSESSMENT)for(const w of WIDTHS)for(const k of METRICS){
   assert.ok(Number.isFinite(a.delta[p][w][k])&&Math.abs(a.delta[p][w][k])<=1);
   if(a.referenceRetained)assert.equal(a.delta[p][w][k],0);
  }
 }
 const byArm=Object.fromEntries(ARMS.map(arm=>{
  const rows=runs.map(r=>r.arms.find(a=>a.arm.id===arm.id));
  return [arm.id,{referenceRetentions:rows.filter(a=>a.referenceRetained).length,
   distinctFinalIds:new Set(rows.map(a=>a.id)).size,
   byWidth:Object.fromEntries(WIDTHS.map(w=>[w,Object.fromEntries(METRICS.map(k=>[k,
     avg(rows.flatMap(a=>ASSESSMENT.map(p=>a.delta[p][w][k])))]))]))}];
 }));
 const contrasts={};
 for(const goal of ['absurd','diligent']){
  for(const [control,treatment] of [
   ['strict-worst','strict-mean'],['bounded-worst','bounded-mean'],
   ['strict-worst','bounded-worst'],['strict-mean','bounded-mean']]){
   const c=goal+'-'+control,t=goal+'-'+treatment;
   const pairs=runs.map(r=>{
    const a=r.arms.find(x=>x.arm.id===c),b=r.arms.find(x=>x.arm.id===t);
    return {seed:r.seed,sameId:a.id===b.id,
     byWidth:Object.fromEntries(WIDTHS.map(w=>[w,Object.fromEntries(METRICS.map(k=>[k,
      avg(ASSESSMENT.map(p=>b.delta[p][w][k]-a.delta[p][w][k]))]))]))};
   });
   contrasts[t+'-minus-'+c]={pairs,meanByWidth:Object.fromEntries(WIDTHS.map(w=>[w,
    Object.fromEntries(METRICS.map(k=>[k,avg(pairs.map(p=>p.byWidth[w][k]))]))]))};
  }
 }
 return {byArm,contrasts,contrastConvention:'treatment-minus-control; descriptive paired seed means'};
}
