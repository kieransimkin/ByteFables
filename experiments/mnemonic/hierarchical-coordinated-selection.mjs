// Prospective hierarchical selection, no assessment inputs.
import assert from 'node:assert/strict';
export const DOMAIN='BFL-hierarchical-coordinated-selection/1';
export const SEEDS=Object.freeze(Array.from({length:8},(_,i)=>0x4d464b01+i));
export const WIDTHS=Object.freeze([32,33]),STRENGTHS=Object.freeze([64,256]);
export const EDGE_COUNT=4,POOL=2,DEV=32,ASSESS=64;
export const ARMS=Object.freeze(['random','exposure','native-edge','native-batch','native-edge-batch','native-strength','native-hierarchy','shared-hierarchy','native-retain']);
export const CONTRASTS=Object.freeze([['exposure','random'],['native-edge','random'],['native-batch','random'],['native-edge-batch','native-edge'],['native-edge-batch','native-batch'],['native-strength','random'],['native-hierarchy','native-edge-batch'],['native-hierarchy','shared-hierarchy'],['native-hierarchy','random'],['native-retain','native-hierarchy']]);
export function fixtures(seed,split,n,hash){
 assert.ok(SEEDS.includes(seed)&&['gate','development','assessment'].includes(split));
 return WIDTHS.flatMap(w=>Array.from({length:n},(_,i)=>{const k=DOMAIN+':'+seed+':'+split+':'+w+':'+i;return (hash(k)+hash(k+':extra')).slice(0,2*w);}));
}
export function chooseEdges(top,rng){
 assert.ok(top.length>=EDGE_COUNT);const a=[...top];
 for(let i=0;i<EDGE_COUNT;i++){const d=rng(a.length-i);assert.ok(Number.isInteger(d)&&d>=0&&d<a.length-i);const j=i+d;[a[i],a[j]]=[a[j],a[i]];}
 const edges=a.slice(0,EDGE_COUNT).map(r=>r.edges);
 assert.equal(new Set(edges.map(e=>JSON.stringify(e))).size,EDGE_COUNT);
 return edges;
}
const valid=x=>Number.isFinite(x)&&Math.abs(x)<=1;
const mean=xs=>xs.length?xs.reduce((s,x)=>s+x,0)/xs.length:null;
const keyset=(r,keys)=>assert.deepEqual(Object.keys(r).sort(),keys.split(' ').sort());
export function select(cells){
 assert.equal(cells.length,EDGE_COUNT*STRENGTHS.length);
 for(const [i,c] of cells.entries()){
  keyset(c,'edge strength anchor exposure batches');
  assert.equal(c.edge,Math.floor(i/2));assert.equal(c.strength,STRENGTHS[i%2]);assert.ok([0,1].includes(c.anchor));
  assert.ok(Array.isArray(c.exposure)&&c.exposure.length===2&&c.exposure.every(x=>Number.isFinite(x)&&x>=0&&x<=1));
  assert.equal(c.batches.length,POOL);
  for(const [j,b] of c.batches.entries()){
   assert.equal(b.index,j);assert.ok(['qualified','rejected'].includes(b.status));
   keyset(b,b.status==='qualified'?'index status native shared':'index status');
   if(b.status==='qualified')for(const k of ['native','shared'])assert.ok(Array.isArray(b[k])&&b[k].length===2&&b[k].every(valid));
  }
 }
 const complete=c=>c.batches.every(b=>b.status==='qualified');
 const score=(c,k)=>Math.min(...WIDTHS.map((_,i)=>mean(c.batches.map(b=>b[k][i]))));
 const best=(items,fn)=>items.length?items.reduce((a,b)=>fn(b)>fn(a)?b:a):null;
 const fixed=cells[1],large=cells.filter(c=>c.strength===256),atEdge=cells.filter(c=>c.edge===0);
 const selectCell=(items,k)=>best(items.filter(complete),c=>score(c,k));
 const pick=(c,batchKey=null)=>{
  if(!c)return null;
  const order=[c.anchor,1-c.anchor].filter(i=>c.batches[i].status==='qualified');
  const batch=batchKey===null?(order.includes(c.anchor)?c.anchor:null):best(order,i=>Math.min(...c.batches[i][batchKey]));
  return batch===null?null:{edge:c.edge,strength:c.strength,batch};
 };
 const edge=selectCell(large,'native'),hier=selectCell(cells,'native'),shared=selectCell(cells,'shared');
 const nh=pick(hier,'native');
 const positive=nh!==null&&Math.min(...hier.batches[nh.batch].native)>0;
 return {random:pick(fixed),exposure:pick(best(large,c=>Math.min(...c.exposure))),
  'native-edge':pick(edge),'native-batch':pick(fixed,'native'),'native-edge-batch':pick(edge,'native'),
  'native-strength':pick(selectCell(atEdge,'native')),'native-hierarchy':nh,'shared-hierarchy':pick(shared,'shared'),
  'native-retain':positive?nh:'reference'};
}
export function decisionInputs(cells){
 return cells.map(c=>({edge:c.edge,strength:c.strength,anchor:c.anchor,exposure:c.exposure,
  batches:c.pool.map(b=>({index:b.index,status:b.status,...(b.status==='qualified'?{
   native:WIDTHS.map(w=>b.development.byWidth[w].nativeDelta),shared:WIDTHS.map(w=>b.development.byWidth[w].sharedDelta)}:{})}))}));
}
export function summarize(rows){
 const byArm=Object.fromEntries(ARMS.map(arm=>{
  const aa=rows.map(r=>r.attempts[arm]),ok=aa.filter(a=>a.status!=='missing');
  return [arm,{evaluated:ok.length,missing:aa.length-ok.length,retained:ok.filter(a=>a.status==='retained').length,
   bothWidthsPositive:ok.filter(a=>WIDTHS.every(w=>a.byWidth[w].nativeDelta>0)).length,
   strengthCounts:Object.fromEntries(STRENGTHS.map(k=>[k,ok.filter(a=>a.choice?.strength===k).length])),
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
