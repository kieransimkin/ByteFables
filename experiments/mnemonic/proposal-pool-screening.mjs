// One development-screened shortlist per goal; same full native gate budget.
import assert from 'node:assert/strict';
import {ARMS as factorialArms,objective,choose,WIDTHS,DEVELOPMENT,ASSESSMENT,HEADS,COUNTS} from './objective-aggregation.mjs';
export {WIDTHS,DEVELOPMENT,ASSESSMENT,HEADS,COUNTS};
export const DOMAIN='BFL-glimmerfable-proposal-pool-screening/1';
export const SEEDS=Object.freeze([0x4d464b01,0x4d464b02]);
export const GOALS=Object.freeze(['absurd','diligent']);
export const METHODS=Object.freeze(['random','screened']);
export const ARMS=Object.freeze(GOALS.flatMap(goal=>METHODS.map(method=>({id:goal+'-'+method,goal,method}))));
export const policy=goal=>factorialArms.find(a=>a.id===goal+'-bounded-mean');
export function fixtures(seed,split,hash){
 assert.ok(SEEDS.includes(seed)&&Object.hasOwn(COUNTS,split));
 return WIDTHS.flatMap(w=>Array.from({length:COUNTS[split]},(_,i)=>{
  const k=DOMAIN+':'+seed+':'+split+':'+w+':'+i;
  return (hash(k)+hash(k+':extra')).slice(0,w*2);
 }));
}
// Random always gets its original sample, even if screening rejected it.
// Screened arms may only choose from rows with valid development evidence.
export function shortlist(rows,randomIndex,reference,goal,method){
 assert.ok(GOALS.includes(goal)&&METHODS.includes(method));
 assert.ok(rows.length===16&&Number.isInteger(randomIndex)&&randomIndex>=0&&randomIndex<16);
 assert.ok(rows.every(r=>['screened','screen-rejected'].includes(r.status)));
 if(method==='random')return rows[randomIndex];
 const available=[reference];
 for(const r of rows)if(r.status==='screened'&&!available.some(x=>x.id===r.id)){
  available.push({...r,status:'qualified'});
 }
 const selected=choose(available,reference,policy(goal));
 return selected.id===reference.id?reference:rows.find(r=>r.id===selected.id);
}
export function decide(shortlisted,reference,goal,qualify){
 if(shortlisted.id===reference.id)return {shortlistId:reference.id,gate:'not-needed',selectedId:reference.id};
 if(shortlisted.status!=='screened')return {shortlistId:shortlisted.id,gate:'screen-rejected',selectedId:reference.id};
 const result=qualify(shortlisted);
 assert.ok(['qualified','rejected'].includes(result.status));
 if(result.status==='rejected')return {shortlistId:shortlisted.id,gate:'rejected',selectedId:reference.id,reason:result.reason};
 const candidate={...shortlisted,status:'qualified'};
 const winner=choose([reference,candidate],reference,policy(goal));
 return {shortlistId:shortlisted.id,gate:'qualified',selectedId:winner.id,certificate:result.certificate,
  validation:result.validation,objective:objective(candidate,reference,policy(goal))};
}
