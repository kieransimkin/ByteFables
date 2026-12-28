// Separate the immutable reference from the descendant-only Pareto front.
import assert from 'node:assert/strict';
import {ARMS,STABILITY_ARM,selectFront} from './matched-fitness-search.mjs';
export function runDescendantArm({arm,seed,generations,baseline,random,proposeDescribed,evaluate,limit=2}){
 assert.ok((arm===ARMS[3]||arm===STABILITY_ARM)&&Number.isInteger(generations)&&generations>=1&&generations<=8);
 assert.ok(Number.isInteger(limit)&&limit>=1&&limit<=16);
 assert.equal(baseline.status,'qualified');
 const rng=random(seed),seen=new Set([baseline.id]),attempts=[],history=[];
 let front=[];
 for(let generation=1;generation<=generations;generation++){
  // Snapshot at the beginning of each generation. No within-generation feedback.
  const parents=[baseline,...front],pool=[...front];
  for(const operator of ['rotation','pruning']){
   const parent=parents[rng(parents.length)],p=proposeDescribed(parent.genome,rng,operator);
   const result=evaluate(p.genome);let status=result.status;
   assert.ok(['qualified','rejected'].includes(status));
   if(status==='qualified'){
    assert.ok(typeof result.id==='string');
    if(seen.has(result.id))status='duplicate';
    else {seen.add(result.id);pool.push(result);}
   }
   attempts.push({generation,operator,parent:parent.id,id:result.id??null,status,reason:result.reason??null,proposal:p.proposal});
  }
  front=pool.length?selectFront(pool,arm.goals,limit):[];
  assert.ok(front.every(f=>f.id!==baseline.id));
  history.push({generation,ids:front.map(f=>f.id),parentIds:parents.map(f=>f.id)});
 }
 return {arm:arm.id,goals:arm.goals,seed,attempts,history,finalists:front};
}
