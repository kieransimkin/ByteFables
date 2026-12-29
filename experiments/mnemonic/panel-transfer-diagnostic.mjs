// Post-hoc diagnostic only: never used to select or promote a genome.
import assert from 'node:assert/strict';
const mean=xs=>xs.reduce((a,b)=>a+b,0)/xs.length;
export function correlation(x,y){
 assert.equal(x.length,y.length);assert.ok(x.every(Number.isFinite)&&y.every(Number.isFinite));
 if(x.length<2)return null;
 const a=x.map(v=>v-mean(x)),b=y.map(v=>v-mean(y));
 const xx=a.reduce((s,v)=>s+v*v,0),yy=b.reduce((s,v)=>s+v*v,0);
 return xx&&yy?Math.max(-1,Math.min(1,a.reduce((s,v,i)=>s+v*b[i],0)/Math.sqrt(xx*yy))):null;
}
export function collectRows(runs,locks){
 const full=[],selected=[];
 assert.ok(runs.length&&new Set(runs.map(r=>r.seed)).size===runs.length);
 for(const run of runs){
  const lock=locks.get(run.seed);assert.equal(lock.seed,run.seed);
  const groups=new Map(),held=new Map();
  for(const p of lock.pool.filter(p=>p.status==='qualified')){
   if(!groups.has(p.id))groups.set(p.id,[]);
   groups.get(p.id).push(p);
  }
  for(const a of run.attempts.filter(a=>a.status==='qualified'&&a.index!==-1)){
   assert.ok(groups.has(a.id));const h=[32,33].map(w=>a.qualityDeltaByWidth[w].semanticDistinctiveness);
   if(held.has(a.id))assert.deepEqual(h,held.get(a.id));else held.set(a.id,h);
  }
  for(const [id,ps] of groups){
   const panel=p=>['development-a','development-b'].map(k=>[32,33].map(w=>p.development.panels[k].semanticDelta[w]));
   const [a,b]=panel(ps[0]);
   for(const p of ps)assert.deepEqual(panel(p),[a,b]);
   const row={seed:run.seed,id,a,b,local:ps[0].localGain,meanLocal:mean(ps.map(p=>p.localGain))};
   assert.ok([...a,...b,row.local,row.meanLocal].every(x=>Number.isFinite(x)&&Math.abs(x)<=1));
   full.push(row);
   if(held.has(id)){const hold=held.get(id);assert.ok(hold.every(x=>Number.isFinite(x)&&Math.abs(x)<=1));selected.push({...row,hold});}
  }
 }
 return {full,selected};
}
function metrics(rows,i,assessed){
 const a=rows.map(r=>r.a[i]),b=rows.map(r=>r.b[i]),local=rows.map(r=>r.local),pool=a.map((x,j)=>(x+b[j])/2),gap=a.map((x,j)=>Math.abs(x-b[j]));
 const base={panelCorrelation:correlation(a,b),panelMeanAbsoluteGap:mean(gap),panelSignAgreement:a.filter((x,j)=>Math.sign(x)===Math.sign(b[j])).length,bothPanelsPositive:a.filter((x,j)=>x>0&&b[j]>0).length,localPooledCorrelation:correlation(local,pool),pooledMean:mean(pool)};
 if(!assessed)return base;
 const hold=rows.map(r=>r.hold[i]),seeds=[...new Set(rows.map(r=>r.seed))];
 const center=xs=>xs.map((x,j)=>x-mean(xs.filter((_,k)=>rows[k].seed===rows[j].seed)));
 const loo=seeds.map(s=>correlation(pool.filter((_,j)=>rows[j].seed!==s),hold.filter((_,j)=>rows[j].seed!==s))).filter(x=>x!==null);
 return {...base,pooledHoldoutCorrelation:correlation(pool,hold),localHoldoutCorrelation:correlation(local,hold),worstHoldoutCorrelation:correlation(a.map((x,j)=>Math.min(x,b[j])),hold),gapAbsoluteErrorCorrelation:correlation(gap,pool.map((x,j)=>Math.abs(x-hold[j]))),withinSeedPooledHoldoutCorrelation:correlation(center(pool),center(hold)),leaveOneSeedOutPooledHoldoutRange:loo.length?[Math.min(...loo),Math.max(...loo)]:null,holdoutMean:mean(hold),pooledHoldoutSignAgreement:pool.filter((x,j)=>Math.sign(x)===Math.sign(hold[j])).length,pooledPositive:pool.filter(x=>x>0).length,pooledAndHoldoutPositive:pool.filter((x,j)=>x>0&&hold[j]>0).length};
}
const pos=xs=>xs.every(x=>x>0);
export function diagnostic(runs,locks,sourceReportSha256){
 const {full,selected}=collectRows(runs,locks);assert.ok(full.length&&selected.length);
 return {schema:'BFL-panel-transfer-diagnostic/1',sourceReportSha256,counts:{seeds:runs.length,qualifiedDistinct:full.length,assessedDistinctNonReference:selected.length,unassessedDistinct:full.length-selected.length,allFourDevelopmentPositive:full.filter(r=>pos([...r.a,...r.b])).length,assessedAllFourDevelopmentPositive:selected.filter(r=>pos([...r.a,...r.b])).length,assessedBothHoldoutPositive:selected.filter(r=>pos(r.hold)).length,assessedAllFourDevelopmentAndBothHoldoutPositive:selected.filter(r=>pos([...r.a,...r.b,...r.hold])).length},widths:Object.fromEntries([32,33].map((w,i)=>[w,{full:metrics(full,i,false),selected:metrics(selected,i,true)}])),duplicateSlotSensitivity:{localPooledCorrelation:[0,1].map(i=>correlation(full.map(r=>r.meanLocal),full.map(r=>(r.a[i]+r.b[i])/2))),localHoldoutCorrelation:[0,1].map(i=>correlation(selected.map(r=>r.meanLocal),selected.map(r=>r.hold[i])))}};
}
