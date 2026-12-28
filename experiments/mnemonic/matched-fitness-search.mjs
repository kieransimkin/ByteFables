// Matched, bounded Pareto search. No holdout outcomes enter this module.
import assert from 'node:assert/strict';
export const ARMS=Object.freeze([
 {id:'coherence',goals:Object.freeze(['coherent'])},
 {id:'phonetic',goals:Object.freeze(['coherent','recallDistinctiveness'])},
 {id:'semantic',goals:Object.freeze(['coherent','semanticDistinctiveness'])},
 {id:'combined',goals:Object.freeze(['coherent','recallDistinctiveness','semanticDistinctiveness'])}
].map(Object.freeze));
export const ALL_GOALS=ARMS[3].goals;
// Separate opt-in arm: preserve the four historical arms and their exact objectives.
export const STABILITY_ARM=Object.freeze({id:'combined-stability',goals:Object.freeze([...ALL_GOALS,'mappingStability'])});
const cmp=(a,b)=>a.id.localeCompare(b.id);
function values(row,goals){
 return goals.map(k=>{const x=row.selection[k];assert.ok(Number.isFinite(x)&&x>=0&&x<=1,'Invalid selection score');return x;});
}
export function selectFront(rows,goals,limit=2){
 assert.ok(Number.isInteger(limit)&&limit>=1&&limit<=16);
 assert.ok(Array.isArray(rows)&&rows.length>0&&goals.length>0);
 const distinct=[...new Map(rows.map(x=>[x.id,x])).values()].sort(cmp);
 const v=new Map(distinct.map(x=>[x.id,values(x,goals)]));
 const dominates=(a,b)=>v.get(a.id).every((x,i)=>x>=v.get(b.id)[i])&&v.get(a.id).some((x,i)=>x>v.get(b.id)[i]);
 const front=distinct.filter(x=>!distinct.some(y=>y!==x&&dominates(y,x)));
 if(front.length<=limit)return front;
 const distance=new Map(front.map(x=>[x.id,0]));
 for(const k of goals){
  const sorted=[...front].sort((a,b)=>a.selection[k]-b.selection[k]||cmp(a,b));
  const lo=sorted[0].selection[k],hi=sorted.at(-1).selection[k];
  if(lo===hi)continue;
  distance.set(sorted[0].id,Infinity);distance.set(sorted.at(-1).id,Infinity);
  for(let i=1;i+1<sorted.length;i++){
   const x=sorted[i];distance.set(x.id,distance.get(x.id)+(sorted[i+1].selection[k]-sorted[i-1].selection[k])/(hi-lo));
  }
 }
 return front.sort((a,b)=>distance.get(a.id)===distance.get(b.id)?cmp(a,b):distance.get(a.id)>distance.get(b.id)?-1:1).slice(0,limit);
}
export function makePublicFixtures(seed,split,count,hash){
 assert.ok(Number.isSafeInteger(seed)&&['selection','holdout'].includes(split)&&Number.isInteger(count)&&count>=1&&count<=64);
 return [32,33].flatMap(bytes=>Array.from({length:count},(_,i)=>{
  const key='BFL-matched-fitness/1:'+seed+':'+split+':'+bytes+':'+i;
  return (hash(key)+hash(key+':extra')).slice(0,bytes*2);
 }));
}
export function runMatchedArm({arm,seed,generations,baseline,random,propose,evaluate,retainIncumbent=false,describeProposal=null,proposeDescribed=null}){
 assert.ok((ARMS.includes(arm)||arm===STABILITY_ARM)&&Number.isInteger(generations)&&generations>=1&&generations<=8);
 const rng=random(seed),attempts=[],history=[];
 let front=[baseline];
 const seen=new Set([baseline.id]);
 for(let generation=1;generation<=generations;generation++){
  const candidates=[...front,...(retainIncumbent?[baseline]:[])];
  // Equal opportunity budgets, not identical descendants after selection diverges.
  for(const operator of ['rotation','pruning']){
   const parent=front[rng(front.length)];
   const described=proposeDescribed?proposeDescribed(parent.genome,rng,operator):null;
   const proposed=described?described.genome:propose(parent.genome,rng,operator);
   const proposal=described?described.proposal:describeProposal?describeProposal(parent.genome,proposed,operator):null;
   const result=evaluate(proposed);
   let status=result.status;
   if(status==='qualified'){
    if(seen.has(result.id))status='duplicate';
    else {seen.add(result.id);candidates.push(result);}
   }
   attempts.push({generation,operator,parent:parent.id,id:result.id??null,status,reason:result.reason??null,...((describeProposal||proposeDescribed)?{proposal}:{}),...(result.selectionDeltaByWidth?{selectionDeltaByWidth:result.selectionDeltaByWidth}:{})});
  }
  front=selectFront(candidates,arm.goals);
  history.push({generation,ids:front.map(x=>x.id)});
 }
 assert.equal(attempts.length,generations*2);
 return {arm:arm.id,goals:arm.goals,seed,attempts,history,finalists:front};
}
