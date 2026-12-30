import assert from 'node:assert/strict';
import {correlation} from './panel-transfer-diagnostic.mjs';
export const DOMAIN='BFL-coordinated-full-pool-transfer/1';
export const PANELS=Object.freeze(['fresh-a','fresh-b']),WIDTHS=Object.freeze([32,33]),N=32;
export function fixtures(panel,hash){
 assert.ok(PANELS.includes(panel));
 return WIDTHS.flatMap(w=>Array.from({length:N},(_,i)=>{const k=DOMAIN+':'+panel+':'+w+':'+i;return (hash(k)+hash(k+':extra')).slice(0,2*w);}));
}
export function collect(locks){
 const rows=[];
 for(const lock of locks){
  if(lock.status==='unavailable')continue;
  assert.equal(lock.status,'proposed');const seen=new Map();
  const selected=new Set(Object.values(lock.choices).filter(i=>Number.isInteger(i)&&i>=0).map(i=>lock.pool[i].id));
  for(const p of lock.pool.filter(p=>p.status==='qualified')){
   if(seen.has(p.id)){const r=seen.get(p.id);assert.deepEqual(r.development,p.development.byWidth);r.slots.push(p.index);continue;}
   const row={seed:lock.seed,strength:lock.strength,id:p.id,index:p.index,slots:[p.index],localGain:p.localGain,development:p.development.byWidth,selected:selected.has(p.id),edits:p.edits};
   seen.set(p.id,row);rows.push(row);
  }
 }
 return rows;
}
const mean=xs=>xs.length?xs.reduce((s,x)=>s+x,0)/xs.length:null;
const corr=(x,y)=>x.length<2||x.every(v=>v===x[0])||y.every(v=>v===y[0])?null:correlation(x,y);
function centered(rows,get){
 const groups=new Map();
 for(const r of rows){const k=r.seed+':'+r.strength;if(!groups.has(k))groups.set(k,[]);groups.get(k).push(r);}
 const out=[];for(const g of groups.values()){const avg=mean(g.map(get));for(const r of g)out.push(get(r)-avg);}
 return out;
}
export function summarize(rows){
 const result={};
 for(const strength of [64,256])for(const group of ['all','selected','unselected']){
  const rs=rows.filter(r=>r.strength===strength&&(group==='all'||r.selected===(group==='selected')));
  const byWidth=Object.fromEntries(WIDTHS.map(w=>{
   const fresh=(r,k)=>mean(PANELS.map(p=>r.fresh[p].byWidth[w][k]));
   const native=r=>fresh(r,'nativeDelta'),shared=r=>fresh(r,'sharedDelta');
   const dn=r=>r.development[w].nativeDelta,ds=r=>r.development[w].sharedDelta,local=r=>r.localGain;
   const compare=(a,b)=>({pooled:corr(rs.map(a),rs.map(b)),withinPool:corr(centered(rs,a),centered(rs,b))});
   return [w,{nativeMean:mean(rs.map(native)),sharedMean:mean(rs.map(shared)),nativePositive:rs.filter(r=>native(r)>0).length,
    sharedHitFraction:mean(rs.map(r=>fresh(r,'sharedHit'))),nativeDistance:mean(rs.map(r=>fresh(r,'nativeDistance'))),
    localToFreshNative:compare(local,native),nativeDevelopmentToFreshNative:compare(dn,native),sharedDevelopmentToFreshNative:compare(ds,native),
    sharedDevelopmentToFreshShared:compare(ds,shared),
    freshNativePanelAgreement:compare(r=>r.fresh['fresh-a'].byWidth[w].nativeDelta,r=>r.fresh['fresh-b'].byWidth[w].nativeDelta),
    freshSharedPanelAgreement:compare(r=>r.fresh['fresh-a'].byWidth[w].sharedDelta,r=>r.fresh['fresh-b'].byWidth[w].sharedDelta)}];
  }));
  result[strength+':'+group]={candidates:rs.length,slots:rs.reduce((s,r)=>s+r.slots.length,0),pools:new Set(rs.map(r=>r.seed+':'+r.strength)).size,byWidth};
 }
 return result;
}
