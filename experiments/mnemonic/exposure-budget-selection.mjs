// Equal proposal budgets, paired candidate identities and development-only decisions.
import assert from 'node:assert/strict';
export const DOMAIN='BFL-exposure-budget-selection/1';
export const SEEDS=Object.freeze(Array.from({length:8},(_,i)=>0x4d464c01+i));
export const WIDTHS=Object.freeze([32,33]),STRENGTH=256,POOL=2,DEV=32,ASSESS=64;
export const ALLOCATIONS=Object.freeze(['uniform','targeted']);
export const SELECTORS=Object.freeze(['anchor','exposure','native','shared']);
export const ARMS=Object.freeze(ALLOCATIONS.flatMap(a=>SELECTORS.map(s=>a+'-'+s)));
export const CONTRASTS=Object.freeze([
 ...ALLOCATIONS.flatMap(a=>[['native','exposure'],['shared','exposure'],['exposure','anchor'],['native','shared']].map(([x,y])=>[a+'-'+x,a+'-'+y])),
 ...SELECTORS.map(s=>['targeted-'+s,'uniform-'+s])
]);
export function fixtures(seed,split,n,hash){
 assert.ok(SEEDS.includes(seed)&&['gate','development','assessment'].includes(split));
 return WIDTHS.flatMap(w=>Array.from({length:n},(_,i)=>{const k=DOMAIN+':'+seed+':'+split+':'+w+':'+i;return (hash(k)+hash(k+':extra')).slice(0,2*w);}));
}
// Ranks are zero-based positions in the pinned top-eight list.
// Both allocation policies use the same seeded random permutation for ties.
export function allocate(rng){
 const p=Array.from({length:8},(_,i)=>i);
 for(let i=0;i<p.length;i++){
  const n=p.length-i,d=rng(n);assert.ok(Number.isInteger(d)&&d>=0&&d<n);
  const j=i+d;[p[i],p[j]]=[p[j],p[i]];
 }
 return {uniform:p.slice(0,4),targeted:p.filter(i=>i<4)};
}
const keys=(r,expected)=>assert.deepEqual(Object.keys(r).sort(),expected.split(' ').sort());
const valid=x=>Number.isFinite(x)&&Math.abs(x)<=1;
const mean=xs=>xs.length?xs.reduce((s,x)=>s+x,0)/xs.length:null;
export function union(allocations){
 keys(allocations,'uniform targeted');
 for(const a of ALLOCATIONS){
  const p=allocations[a];assert.ok(Array.isArray(p)&&p.length===4&&new Set(p).size===4&&p.every(i=>Number.isInteger(i)&&i>=0&&i<8));
 }
 assert.ok(allocations.targeted.every(i=>i<4));
 return [...new Set([...allocations.uniform,...allocations.targeted])].sort((a,b)=>a-b);
}
export function decisionInputs(cells){
 return cells.map(c=>({edge:c.edge,anchor:c.anchor,exposure:c.exposure,batches:c.pool.map(b=>({
  index:b.index,status:b.status,...(b.status==='qualified'?{
   native:WIDTHS.map(w=>b.development.byWidth[w].nativeDelta),
   shared:WIDTHS.map(w=>b.development.byWidth[w].sharedDelta)}:{})
 }))}));
}
export function select(allocations,cells){
 const expected=union(allocations);assert.deepEqual(cells.map(c=>c.edge),expected);
 for(const c of cells){
  keys(c,'edge anchor exposure batches');assert.ok([0,1].includes(c.anchor));
  assert.ok(Array.isArray(c.exposure)&&c.exposure.length===2&&c.exposure.every(x=>Number.isFinite(x)&&x>=0&&x<=1));
  assert.equal(c.batches.length,POOL);
  for(const [i,b] of c.batches.entries()){
   assert.equal(b.index,i);assert.ok(['qualified','rejected'].includes(b.status));
   keys(b,b.status==='qualified'?'index status native shared':'index status');
   if(b.status==='qualified')for(const k of ['native','shared'])assert.ok(Array.isArray(b[k])&&b[k].length===2&&b[k].every(valid));
  }
 }
 const byEdge=new Map(cells.map(c=>[c.edge,c]));
 const best=(xs,score)=>xs.length?xs.reduce((a,b)=>score(b)>score(a)?b:a):null;
 const complete=c=>c.batches.every(b=>b.status==='qualified');
 const cellScore=(c,k)=>Math.min(...WIDTHS.map((_,i)=>mean(c.batches.map(b=>b[k][i]))));
 const pick=(c,key=null)=>{
  if(!c)return null;
  const order=[c.anchor,1-c.anchor].filter(i=>c.batches[i].status==='qualified');
  const batch=key===null?(order.includes(c.anchor)?c.anchor:null):best(order,i=>Math.min(...c.batches[i][key]));
  return batch===null?null:{edge:c.edge,strength:STRENGTH,batch};
 };
 const choices={},budgets={};
 for(const a of ALLOCATIONS){
  const cs=allocations[a].map(e=>byEdge.get(e)),qualified=cs.flatMap(c=>c.batches).filter(b=>b.status==='qualified').length;
  const completeCells=cs.filter(complete);
  choices[a+'-anchor']=pick(cs[0]);
  choices[a+'-exposure']=pick(best(cs,c=>Math.min(...c.exposure)));
  for(const k of ['native','shared'])choices[a+'-'+k]=pick(best(completeCells,c=>cellScore(c,k)),k);
  budgets[a]={proposalSlots:cs.length*POOL,qualified,completeCells:completeCells.length,developmentPairs:qualified*DEV*WIDTHS.length};
 }
 return {choices,budgets};
}
export function summarize(rows){
 const byArm=Object.fromEntries(ARMS.map(arm=>{
  const [allocation,selector]=arm.split('-'),aa=rows.map(r=>r.attempts[arm]),ok=aa.filter(a=>a.status!=='missing');
  const budgets=rows.map(r=>r.budgets[allocation]);
  const devPairs=budgets.reduce((s,b)=>s+b.developmentPairs,0);
  return [arm,{evaluated:ok.length,missing:aa.length-ok.length,
   bothWidthsPositive:ok.filter(a=>WIDTHS.every(w=>a.byWidth[w].nativeDelta>0)).length,
   budget:{proposalSlots:budgets.reduce((s,b)=>s+b.proposalSlots,0),qualified:budgets.reduce((s,b)=>s+b.qualified,0),
    developmentPairs:devPairs,decisionSemanticScores:['native','shared'].includes(selector)?devPairs:0},
   byWidth:Object.fromEntries(WIDTHS.map((w,j)=>[w,ok.length?{
    nativeDelta:mean(ok.map(a=>a.byWidth[w].nativeDelta)),sharedDelta:mean(ok.map(a=>a.byWidth[w].sharedDelta)),
    coherenceDelta:mean(ok.map(a=>a.byWidth[w].coherenceDelta)),nativeDistance:mean(ok.map(a=>a.byWidth[w].nativeDistance)),
    sharedDistance:mean(ok.map(a=>a.byWidth[w].sharedDistance)),sharedHit:mean(ok.map(a=>a.byWidth[w].sharedHit)),
    fullRankExposure:mean(ok.map(a=>a.exposure[j]))}:null]))}];
 }));
 const contrasts=Object.fromEntries(CONTRASTS.map(([a,b])=>{
  const rs=rows.filter(r=>r.attempts[a].status!=='missing'&&r.attempts[b].status!=='missing');
  return [a+'-minus-'+b,Object.fromEntries(WIDTHS.map(w=>{
   const ds=rs.map(r=>r.attempts[a].byWidth[w].nativeDelta-r.attempts[b].byWidth[w].nativeDelta);
   return [w,{n:ds.length,meanDelta:mean(ds),wins:ds.filter(x=>x>0).length,ties:ds.filter(x=>x===0).length,losses:ds.filter(x=>x<0).length}];
  }))];
 }));
 return {seeds:rows.length,byArm,contrasts};
}
