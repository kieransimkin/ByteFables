import assert from 'node:assert/strict';
export const DOMAIN='BFL-exposure-coherence-transfer/1';
export const PANELS=Object.freeze(['fresh-a','fresh-b']),WIDTHS=Object.freeze([32,33]),N=64;
export const PREFIXES=Object.freeze([8,16,32,64]);
export function fixtures(panel,hash){
 assert.ok(PANELS.includes(panel));
 return WIDTHS.flatMap(w=>Array.from({length:N},(_,i)=>{const k=DOMAIN+':'+panel+':'+w+':'+i;return (hash(k)+hash(k+':extra')).slice(0,2*w);}));
}
export function collect(locks){
 const rows=[];
 for(const l of locks){
  assert.deepEqual(l.pool.map(p=>p.index),[0,1,2,3]);
  const selected=new Set(Object.values(l.choices).filter(i=>Number.isInteger(i)&&i>=0).map(i=>l.pool[i].id)),seen=new Map();
  for(const p of l.pool.filter(p=>p.status==='qualified')){
   if(seen.has(p.id)){const r=seen.get(p.id);assert.deepEqual(r.development,p.development.byWidth);r.slots.push(p.index);continue;}
   const r={seed:l.seed,id:p.id,slots:[p.index],selected:selected.has(p.id),development:p.development.byWidth};
   seen.set(p.id,r);rows.push(r);
  }
 }
 return rows;
}
const mean=xs=>xs.length?xs.reduce((s,x)=>s+x,0)/xs.length:null;
function corr(x,y){
 assert.equal(x.length,y.length);assert.ok([...x,...y].every(Number.isFinite));
 if(x.length<2||x.every(v=>v===x[0])||y.every(v=>v===y[0]))return null;
 const mx=mean(x),my=mean(y),a=x.map(v=>v-mx),b=y.map(v=>v-my);
 const xx=a.reduce((s,v)=>s+v*v,0),yy=b.reduce((s,v)=>s+v*v,0);
 return xx&&yy?Math.max(-1,Math.min(1,a.reduce((s,v,i)=>s+v*b[i],0)/Math.sqrt(xx*yy))):null;
}
function centered(rows,get){
 const groups=new Map();for(const r of rows){if(!groups.has(r.seed))groups.set(r.seed,[]);groups.get(r.seed).push(r);}
 return [...groups.values()].flatMap(g=>{const v=g.map(get),m=mean(v);return v.map(x=>x-m);});
}
function association(rows,x,y){
 return {pooled:corr(rows.map(x),rows.map(y)),withinSeed:corr(centered(rows,x),centered(rows,y))};
}
function signCounts(rows,predict,actual){
 const counts={bothPass:0,predictedPassOnly:0,freshPassOnly:0,bothFail:0};
 for(const r of rows){const p=predict(r),a=actual(r);counts[p?(a?'bothPass':'predictedPassOnly'):(a?'freshPassOnly':'bothFail')]++;}
 return counts;
}
function prefix(r,p,w,n){
 const j=WIDTHS.indexOf(w);assert.ok(j>=0&&PREFIXES.includes(n));
 const obs=r.fresh[p].obs.slice(j*N,j*N+n);
 assert.equal(obs.length,n);assert.ok(obs.every((o,i)=>o.width===w&&o.index===i&&Number.isFinite(o.coherenceDelta)));
 return mean(obs.map(o=>o.coherenceDelta));
}
export function summarize(rows){
 const result={};
 for(const group of ['all','selected','unselected']){
  const rs=rows.filter(r=>group==='all'||r.selected===(group==='selected'));
  const original=(r,w)=>r.development[w].coherenceDelta;
  const a=(r,w,n)=>prefix(r,PANELS[0],w,n),b=(r,w)=>prefix(r,PANELS[1],w,N);
  const f=(r,w)=>mean([a(r,w,N),b(r,w)]);
  const byWidth=Object.fromEntries(WIDTHS.map(w=>[w,{
   developmentMean:mean(rs.map(r=>original(r,w))),freshMean:mean(rs.map(r=>f(r,w))),
   developmentToFresh:association(rs,r=>original(r,w),r=>f(r,w)),
   originalToPanelB:association(rs,r=>original(r,w),r=>b(r,w)),
   originalSigns:signCounts(rs,r=>original(r,w)>=0,r=>f(r,w)>=0),
   prefixToPanelB:Object.fromEntries(PREFIXES.map(n=>[n,{...association(rs,r=>a(r,w,n),r=>b(r,w)),signs:signCounts(rs,r=>a(r,w,n)>=0,r=>b(r,w)>=0)}]))
  }]));
  result[group]={candidates:rs.length,slots:rs.reduce((s,r)=>s+r.slots.length,0),seeds:new Set(rs.map(r=>r.seed)).size,byWidth,
   jointOriginalSigns:signCounts(rs,r=>WIDTHS.every(w=>original(r,w)>=0),r=>WIDTHS.every(w=>f(r,w)>=0)),
   jointPrefixSigns:Object.fromEntries(PREFIXES.map(n=>[n,signCounts(rs,r=>WIDTHS.every(w=>a(r,w,n)>=0),r=>WIDTHS.every(w=>b(r,w)>=0))]))};
 }
 return result;
}
