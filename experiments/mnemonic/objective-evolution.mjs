// Fixed-budget prospective comparison; selection has no assessment argument.
import assert from 'node:assert/strict';
export const DOMAIN='BFL-glimmerfable-objective-evolution/1';
export const SEEDS=Object.freeze([0x4d464901,0x4d464902]);
export const WIDTHS=Object.freeze([32,33]);
export const DEVELOPMENT=Object.freeze(['development-a','development-b']);
export const ASSESSMENT=Object.freeze(['assessment-a','assessment-b']);
export const HEADS=Object.freeze(['coherent','absurd','diligent']);
export const ARMS=Object.freeze(['coherent','absurd','diligent']);
export const GENERATIONS=2, PROPOSALS=2;
export const COUNTS=Object.freeze({gate:2,'development-a':4,'development-b':4,'assessment-a':8,'assessment-b':8});
export function fixtures(seed,split,hash){
 assert.ok(SEEDS.includes(seed)&&Object.hasOwn(COUNTS,split));
 return WIDTHS.flatMap(w=>Array.from({length:COUNTS[split]},(_,i)=>{
  const k=DOMAIN+':'+seed+':'+split+':'+w+':'+i;
  return (hash(k)+hash(k+':extra')).slice(0,w*2);
 }));
}
export function validateDevelopment(scores){
 assert.deepEqual(Object.keys(scores),DEVELOPMENT);
 for(const p of DEVELOPMENT){
  assert.deepEqual(Object.keys(scores[p]),WIDTHS.map(String));
  for(const w of WIDTHS){
   assert.deepEqual(Object.keys(scores[p][w]),HEADS);
   assert.ok(Object.values(scores[p][w]).every(v=>Number.isFinite(v)&&v>=0&&v<=1));
  }
 }
}
export function objective(row,reference,goal){
 assert.ok(ARMS.includes(goal));
 validateDevelopment(row.development);validateDevelopment(reference.development);
 const deltas=DEVELOPMENT.flatMap(p=>WIDTHS.map(w=>row.development[p][w][goal]-reference.development[p][w][goal]));
 const coherence=DEVELOPMENT.flatMap(p=>WIDTHS.map(w=>row.development[p][w].coherent-reference.development[p][w].coherent));
 return {eligible:coherence.every(x=>x>=0),worst:Math.min(...deltas),mean:deltas.reduce((a,b)=>a+b,0)/deltas.length};
}
export function choose(rows,reference,goal){
 assert.ok(rows.length&&rows[0].id===reference.id&&rows.every(r=>r.status==='qualified'));
 // Reference first, then incumbent, then proposals; exact ties retain earlier identity.
 let best=reference,b=objective(reference,reference,goal);
 for(const row of rows){
  const a=objective(row,reference,goal);
  if(a.eligible&&(a.worst>b.worst||(a.worst===b.worst&&a.mean>b.mean))){best=row;b=a;}
 }
 return best;
}
export function evolve({goal,reference,propose,evaluate}){
 assert.ok(ARMS.includes(goal));
 let incumbent=reference;
 const history=[];
 for(let generation=1;generation<=GENERATIONS;generation++){
  const parent=incumbent,attempts=[],eligible=[reference,...(parent.id===reference.id?[]:[parent])];
  for(let slot=0;slot<PROPOSALS;slot++){
   const proposal=propose(parent,generation,slot),row=evaluate(proposal);
   assert.ok(['qualified','rejected','no-op'].includes(row.status));
   attempts.push({slot,id:row.id,status:row.status,reason:row.reason??null,
    proposal:proposal.receipt,...(row.status==='qualified'?{development:row.development,certificate:row.certificate,validation:row.validation}:{})});
   if(row.status==='qualified'&&!eligible.some(x=>x.id===row.id))eligible.push(row);
  }
  incumbent=choose(eligible,reference,goal);
  history.push({generation,parentId:parent.id,attempts,selectedId:incumbent.id,
   objective:objective(incumbent,reference,goal)});
 }
 return {goal,history,final:incumbent};
}
