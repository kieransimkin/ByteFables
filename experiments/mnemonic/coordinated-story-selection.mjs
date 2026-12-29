// Fixed-pool selection; assessment values never enter the selector.
import assert from 'node:assert/strict';
export const DOMAIN='BFL-coordinated-story-selection/1';
export const SEEDS=Object.freeze(Array.from({length:8},(_,i)=>0x4d464a01+i));
export const STRENGTHS=Object.freeze([64,256]);
export const WIDTHS=Object.freeze([32,33]);
export const ARMS=Object.freeze(['random','local','shared-story','native-story','native-retain']);
export const DEV=32,ASSESS=64,POOL=4;
export function fixtures(seed,split,n,hash){
 assert.ok(SEEDS.includes(seed)&&['gate','development','assessment'].includes(split));
 return WIDTHS.flatMap(w=>Array.from({length:n},(_,i)=>{const k=DOMAIN+':'+seed+':'+split+':'+w+':'+i;return (hash(k)+hash(k+':extra')).slice(0,2*w);}));
}
const finite=x=>Number.isFinite(x)&&Math.abs(x)<=1;
export function select(rows,anchor){
 assert.equal(rows.length,POOL);assert.ok(Number.isInteger(anchor)&&anchor>=0&&anchor<POOL);
 for(const [i,r] of rows.entries()){
  assert.equal(r.index,i);
  assert.ok(['qualified','rejected'].includes(r.status));
  assert.deepEqual(Object.keys(r).sort(),r.status==='qualified'?['index','localGain','native','shared','status']:['index','localGain','status']);
  assert.ok(finite(r.localGain));
  if(r.status==='qualified')for(const key of ['native','shared'])assert.ok(Array.isArray(r[key])&&r[key].length===2&&r[key].every(finite));
 }
 const order=Array.from({length:POOL},(_,i)=>(anchor+i)%POOL).filter(i=>rows[i].status==='qualified');
 // The random anchor is not replaced if it fails the gate; missingness is explicit.
 const best=score=>order.length?order.reduce((a,b)=>score(rows[b])>score(rows[a])?b:a):null;
 const local=best(r=>r.localGain),shared=best(r=>Math.min(...r.shared)),native=best(r=>Math.min(...r.native));
 return {random:rows[anchor].status==='qualified'?anchor:null,local,'shared-story':shared,'native-story':native,
  'native-retain':native===null||Math.min(...rows[native].native)<=0?-1:native};
}
const mean=xs=>xs.length?xs.reduce((s,x)=>s+x,0)/xs.length:null;
export const METRICS=Object.freeze(['nativeDelta','sharedDelta','nativeDistance','sharedDistance','coherenceDelta','sharedHit']);
export function widthSummary(obs,n){
 assert.equal(obs.length,2*n);
 return Object.fromEntries(WIDTHS.map((w,j)=>{
  const a=obs.slice(j*n,(j+1)*n);
  for(const [i,r] of a.entries()){assert.equal(r.width,w);assert.equal(r.index,i);for(const key of METRICS)assert.ok(finite(r[key]));}
  return [w,Object.fromEntries(METRICS.map(k=>[k,mean(a.map(r=>r[k]))]))];
 }));
}
export function summarize(rows){
 return Object.fromEntries(STRENGTHS.map(k=>{
  const s=rows.filter(r=>r.strength===k),available=s.filter(r=>r.status==='proposed');
  const byArm=Object.fromEntries(ARMS.map(arm=>{
   const selected=available.map(r=>r.attempts[arm]),ok=selected.filter(r=>r.status!=='missing');
   return [arm,{available:available.length,evaluated:ok.length,missing:selected.length-ok.length,retained:ok.filter(r=>r.status==='retained').length,
    bothWidthsPositive:ok.filter(r=>WIDTHS.every(w=>r.byWidth[w].nativeDelta>0)).length,
    byWidth:Object.fromEntries(WIDTHS.map(w=>[w,ok.length?Object.fromEntries(METRICS.map(key=>[key,mean(ok.map(r=>r.byWidth[w][key]))])):null]))}];
  }));
  const contrasts=Object.fromEntries([['local','random'],['shared-story','local'],['native-story','local'],['native-story','shared-story'],['native-retain','native-story']].map(([a,b])=>{
   const p=available.filter(r=>r.attempts[a].status!=='missing'&&r.attempts[b].status!=='missing');
   return [a+'-minus-'+b,Object.fromEntries(WIDTHS.map(w=>{
    const ds=p.map(r=>r.attempts[a].byWidth[w].nativeDelta-r.attempts[b].byWidth[w].nativeDelta);
    return [w,{n:ds.length,meanDelta:mean(ds),wins:ds.filter(x=>x>0).length,ties:ds.filter(x=>x===0).length,losses:ds.filter(x=>x<0).length}];
   }))];
  }));
  return [k,{seeds:s.length,available:available.length,byArm,contrasts}];
 }));
}
