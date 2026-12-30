// Exposure-first proposal selection with a nonnegative development coherence floor.
import assert from 'node:assert/strict';
export const DOMAIN='BFL-exposure-coherence-guard/1';
export const SEEDS=Object.freeze(Array.from({length:8},(_,i)=>0x4d464d01+i));
export const WIDTHS=Object.freeze([32,33]),STRENGTH=256,POOL=4,DEV=32,ASSESS=64;
export const ARMS=Object.freeze(['exposure','anchor-retain','first-feasible','best-feasible']);
export const CONTRASTS=Object.freeze([['anchor-retain','exposure'],['first-feasible','exposure'],['best-feasible','exposure'],['first-feasible','anchor-retain'],['best-feasible','first-feasible']]);
const mean=xs=>xs.length?xs.reduce((s,x)=>s+x,0)/xs.length:null;
const finite=x=>Number.isFinite(x)&&Math.abs(x)<=1;
export function fixtures(seed,split,n,hash){
 assert.ok(SEEDS.includes(seed)&&['gate','development','assessment'].includes(split));
 return WIDTHS.flatMap(w=>Array.from({length:n},(_,i)=>{const k=DOMAIN+':'+seed+':'+split+':'+w+':'+i;return (hash(k)+hash(k+':extra')).slice(0,2*w);}));
}
export function coherenceSummary(obs,n,baseline=new Map()){
 assert.equal(obs.length,2*n);
 return Object.fromEntries(WIDTHS.map((w,j)=>{
  const rows=obs.slice(j*n,(j+1)*n);
  for(const [i,r] of rows.entries()){
   assert.deepEqual(Object.keys(r).sort(),['coherenceDelta','index','nativeCandidateSha256','nativeReferenceSha256','width']);
   assert.equal(r.width,w);assert.equal(r.index,i);assert.ok(finite(r.coherenceDelta));
   for(const k of ['nativeReferenceSha256','nativeCandidateSha256'])assert.match(r[k],/^[a-f0-9]{64}$/);
   const key=w+':'+i;if(baseline.has(key))assert.equal(r.nativeReferenceSha256,baseline.get(key));else baseline.set(key,r.nativeReferenceSha256);
   if(r.nativeCandidateSha256===r.nativeReferenceSha256)assert.equal(r.coherenceDelta,0);
  }
  return [w,{coherenceDelta:mean(rows.map(r=>r.coherenceDelta))}];
 }));
}
export function decisionInputs(pool){
 return pool.map(b=>({index:b.index,status:b.status,...(b.status==='qualified'?{coherence:WIDTHS.map(w=>b.development.byWidth[w].coherenceDelta)}:{})}));
}
export function select(pool,anchor){
 assert.equal(pool.length,POOL);assert.ok(Number.isInteger(anchor)&&anchor>=0&&anchor<POOL);
 for(const [i,b] of pool.entries()){
  assert.equal(b.index,i);assert.ok(['qualified','rejected'].includes(b.status));
  assert.deepEqual(Object.keys(b).sort(),b.status==='qualified'?['coherence','index','status']:['index','status']);
  if(b.status==='qualified')assert.ok(Array.isArray(b.coherence)&&b.coherence.length===2&&b.coherence.every(finite));
 }
 const order=Array.from({length:POOL},(_,i)=>(anchor+i)%POOL);
 const qualified=order.filter(i=>pool[i].status==='qualified');
 const safe=i=>pool[i].coherence.every(x=>x>=0);
 const feasible=qualified.filter(safe),first=feasible[0]??null;
 const best=feasible.length?feasible.reduce((a,b)=>Math.min(...pool[b].coherence)>Math.min(...pool[a].coherence)?b:a):null;
 const anchorOK=qualified.includes(anchor),firstCount=first===null?qualified.length:qualified.indexOf(first)+1;
 const choices={exposure:anchorOK?anchor:null,'anchor-retain':anchorOK&&safe(anchor)?anchor:-1,'first-feasible':first??-1,'best-feasible':best??-1};
 const counts={exposure:0,'anchor-retain':anchorOK?1:0,'first-feasible':firstCount,'best-feasible':qualified.length};
 const budgets=Object.fromEntries(ARMS.map(a=>[a,{proposalSlots:POOL,qualified:qualified.length,decisionCoherenceScores:counts[a]*DEV*WIDTHS.length,decisionSemanticScores:0}]));
 return {choices,budgets};
}
export function summarize(rows){
 const byArm=Object.fromEntries(ARMS.map(arm=>{
  const aa=rows.map(r=>r.attempts[arm]),ok=aa.filter(a=>a.status!=='missing'),changed=ok.filter(a=>a.status==='qualified');
  const budget=Object.fromEntries(['proposalSlots','qualified','decisionCoherenceScores','decisionSemanticScores'].map(k=>[k,rows.reduce((s,r)=>s+r.budgets[arm][k],0)]));
  return [arm,{evaluated:ok.length,missing:aa.length-ok.length,retained:ok.length-changed.length,
   bothNativePositive:ok.filter(a=>WIDTHS.every(w=>a.byWidth[w].nativeDelta>0)).length,
   bothCoherenceNonnegative:ok.filter(a=>WIDTHS.every(w=>a.byWidth[w].coherenceDelta>=0)).length,
   bothObjectives:ok.filter(a=>WIDTHS.every(w=>a.byWidth[w].nativeDelta>0&&a.byWidth[w].coherenceDelta>=0)).length,
   budget,byWidth:Object.fromEntries(WIDTHS.map((w,j)=>[w,ok.length?{
    ...Object.fromEntries(['nativeDelta','sharedDelta','coherenceDelta','nativeDistance','sharedDistance','sharedHit'].map(k=>[k,mean(ok.map(a=>a.byWidth[w][k]))])),
    fullRankExposure:mean(ok.map(a=>a.exposure[j])),mutatedNativeDelta:mean(changed.map(a=>a.byWidth[w].nativeDelta)),mutatedCoherenceDelta:mean(changed.map(a=>a.byWidth[w].coherenceDelta))}:null]))}];
 }));
 const contrasts=Object.fromEntries(CONTRASTS.map(([a,b])=>{
  const rs=rows.filter(r=>r.attempts[a].status!=='missing'&&r.attempts[b].status!=='missing');
  return [a+'-minus-'+b,Object.fromEntries(WIDTHS.map(w=>[w,Object.fromEntries(['nativeDelta','coherenceDelta'].map(k=>{
   const ds=rs.map(r=>r.attempts[a].byWidth[w][k]-r.attempts[b].byWidth[w][k]);
   return [k,{n:ds.length,meanDelta:mean(ds),wins:ds.filter(x=>x>0).length,ties:ds.filter(x=>x===0).length,losses:ds.filter(x=>x<0).length}];
  }))]))];
 }));
 return {seeds:rows.length,byArm,contrasts};
}
