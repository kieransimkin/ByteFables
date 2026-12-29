// Descriptive ancestry diagnostics. No holdout enters selection.
import assert from 'node:assert/strict';
const categories=['rotation-only','pruning-only','mixed','ambiguous'];
const widths=[32,33],mean=x=>x.length?x.reduce((a,b)=>a+b,0)/x.length:null;
function category(ops){assert.ok(ops.length);return new Set(ops).size>1?'mixed':ops[0]+'-only';}
export function mutationLineage(report){
 const base=report.source.suffixId,selection=new Map(),holdout=new Map(),arms={};
 function add(target,seed,id,ops,mapping){
  const key=seed+':'+id,kind=category(ops),distances=widths.map(w=>mapping.byWidth[w].meanNormalizedDistance);
  assert.ok(distances.every(x=>Number.isFinite(x)&&x>=0&&x<=1));
  if(!target.has(key))target.set(key,{seed,id,kinds:new Set(),distances});
  const row=target.get(key);assert.deepEqual(row.distances,distances);row.kinds.add(kind);
  return kind;
 }
 for(const run of report.runs){
  const ev=new Map(run.selectionEvaluations.map(x=>[x.id,x]));
  assert.equal(ev.size,run.selectionEvaluations.length);
  for(const arm of run.arms){
   const lineage=new Map([[base,[]]]);
   for(const attempt of arm.attempts){
    assert.ok(lineage.has(attempt.parent),'Unknown qualified parent');
    assert.ok(['rotation','pruning'].includes(attempt.operator));
    if(attempt.status!=='qualified'){assert.ok(['duplicate','rejected'].includes(attempt.status));continue;}
    assert.ok(attempt.id!==base&&!lineage.has(attempt.id));
    const ops=[...lineage.get(attempt.parent),attempt.operator];lineage.set(attempt.id,ops);
    const row=ev.get(attempt.id);assert.equal(row?.status,'qualified');
    add(selection,run.seed,attempt.id,ops,row.selectionMapping);
   }
   const counts=Object.fromEntries(categories.map(k=>[k,0]));
   for(const f of arm.finalists){
    assert.ok(f.id!==base&&lineage.has(f.id));
    const kind=add(holdout,run.seed,f.id,lineage.get(f.id),f.mapping);counts[kind]++;
   }
   (arms[arm.arm]??=[]).push({seed:run.seed,slots:arm.finalists.length,counts});
  }
 }
 function summarize(map){
  const rows=[...map.values()].map(r=>({seed:r.seed,id:r.id,category:r.kinds.size===1?[...r.kinds][0]:'ambiguous',distances:r.distances}));
  return {uniqueSeedGenomes:rows.length,byCategory:Object.fromEntries(categories.map(k=>{
   const members=rows.filter(r=>r.category===k);
   return [k,{count:members.length,meanDistanceByWidth:Object.fromEntries(widths.map((w,i)=>[w,mean(members.map(r=>r.distances[i]))]))}];
  })),rows};
 }
 return {selection:summarize(selection),holdout:summarize(holdout),byArm:Object.fromEntries(Object.entries(arms).map(([k,rows])=>[k,{seeds:rows.length,slots:rows.reduce((n,r)=>n+r.slots,0),counts:Object.fromEntries(categories.map(c=>[c,rows.reduce((n,r)=>n+r.counts[c],0)])),rows}]))};
}
