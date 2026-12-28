// Read-only paired diagnostic. Never rank candidates using the holdout.
import assert from 'node:assert/strict';
import {mappingFitness} from './mapping-fitness.mjs';
const mean=a=>a.length?a.reduce((s,v)=>s+v,0)/a.length:null;
export function frontDiagnostics(runs,policies,incumbent){
 assert.ok(runs.length&&new Set(runs.map(r=>r.seed)).size===runs.length);
 return Object.fromEntries(policies.map(policy=>{
  const pairs=runs.map(r=>{
   const c=r.arms.find(a=>a.policy===policy&&a.objective==='quality'),t=r.arms.find(a=>a.policy===policy&&a.objective==='quality-stability');
   assert.ok(c&&t&&c.history.length===t.history.length&&c.history.length>0);
   const ids=a=>a.finalists.map(f=>f.id),same=(a,b)=>a.length===b.length&&a.every(x=>b.includes(x));
   const ci=ids(c),ti=ids(t);
   assert.ok(ci.length&&ti.length&&new Set(ci).size===ci.length&&new Set(ti).size===ti.length);
   const first=c.history.findIndex((h,i)=>!same(h.ids,t.history[i].ids));
   const novel=a=>a.finalists.filter(f=>f.id!==incumbent);
   const transfer=a=>mean(novel(a).map(f=>mappingFitness(f.mapping).worstWidth-mappingFitness(f.selectionMapping).worstWidth));
   return {seed:r.seed,firstDivergenceGeneration:first<0?null:c.history[first].generation,identicalFinalFront:same(ci,ti),sharedFinalists:ci.filter(id=>ti.includes(id)).length,unionFinalists:new Set([...ci,...ti]).size,controlNovelSlots:novel(c).length,treatmentNovelSlots:novel(t).length,controlNovelTransfer:transfer(c),treatmentNovelTransfer:transfer(t)};
  });
  const common=pairs.filter(p=>p.controlNovelTransfer!==null&&p.treatmentNovelTransfer!==null);
  return [policy,{pairs,seeds:pairs.length,divergentSeeds:pairs.filter(p=>p.firstDivergenceGeneration!==null).length,identicalFinalFrontSeeds:pairs.filter(p=>p.identicalFinalFront).length,commonNovelSeedCount:common.length,pairedNovelTransferDifference:mean(common.map(p=>p.treatmentNovelTransfer-p.controlNovelTransfer))}];
 }));
}
