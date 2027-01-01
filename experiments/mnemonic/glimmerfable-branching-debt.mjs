// Exact two-state continuation with at most one outstanding grounding debt.
import assert from 'node:assert/strict';
export function debtCounts(opening,clear,borrow,settle,max=512){
 assert.ok(opening.length===2&&opening.every(n=>typeof n==='bigint'&&n>=0n));
 assert.ok(typeof borrow==='bigint'&&borrow>=0n);
 for(const rows of [clear,settle]){
  assert.ok(new Set(rows.map(([w])=>w)).size===rows.length);
  assert.ok(rows.every(([w,n])=>Number.isSafeInteger(w)&&w>0&&typeof n==='bigint'&&n>0n));
 }
 const a=[1n],b=[0n],at=(xs,i)=>xs[i]??0n;
 // Counts of width patterns must count each width sequence once, not each
 // possible state path. Determinise the two-state width-only automaton.
 const widths=[...new Set([...clear.map(r=>r[0]),...settle.map(r=>r[0]),...(borrow?[2]:[])])].sort((x,y)=>x-y);
 const C=new Set(clear.map(r=>r[0])),S=new Set(settle.map(r=>r[0]));
 const dp=[[0n],[1n],[0n],[1n]];
 const next=(mask,w)=>(((mask&1)&&C.has(w)||(mask&2)&&S.has(w))?1:0)|((mask&1)&&borrow&&w===2?2:0);
 for(let w=1;w<=max;w++){
  a.push(clear.reduce((n,[l,m])=>n+m*at(a,w-l),0n)+borrow*at(b,w-2));
  b.push(settle.reduce((n,[l,m])=>n+m*at(a,w-l),0n));
  dp[0].push(0n);
  for(let mask=1;mask<=3;mask++)dp[mask].push(widths.reduce((n,l)=>n+at(dp[next(mask,l)],w-l),0n));
 }
 const total=a.map((_,w)=>opening[0]*at(a,w-2)+opening[1]*at(a,w-3));
 const patterns=a.map((_,w)=>(opening[0]>0n?at(dp[1],w-2):0n)+(opening[1]>0n?at(dp[1],w-3):0n));
 return {total,patterns};
}
// Membership is state-dependent: a shard can occur in both the deferred
// first-slot and the anchored repayment state only if its surface is
// grounded. The receipt stores exact transition IDs, not naming heuristics.
export function inspectDebt(path,tails,anchors,gate){
 const borrow=new Set(gate.borrow),clear=new Set(gate.clear),settle=new Set(gate.settle);
 assert.equal(path.length,tails.length+1);
 let owed=false,borrowed=0,repaid=0,ungrounded=0;
 for(const [i,ws] of tails.entries()){
  const id=path[i+1],hit=ws.some(w=>anchors.has(w));
  if(owed){assert.ok(settle.has(id)&&hit,'Grounding debt was not repaid');owed=false;repaid++;}
  else if(borrow.has(id)){assert.equal(ws.length,2);owed=true;borrowed++;if(!hit)ungrounded++;}
  else assert.ok(clear.has(id)&&hit,'Unrecognised or ungrounded clear transition');
 }
 assert.ok(!owed,'Unpaid grounding debt at mnemonic end');
 assert.equal(borrowed,repaid);
 return {borrowed,repaid,ungrounded};
}

// Evaluate bounded deterministic thresholds of the anchor/full ratio.
// For equal borrowed mass, a larger early mass can only increase capacity.
// The sampled frontier is a heuristic, not an exhaustive partition proof.
export function targetGate(opening,rows,special,baselineEarly,{maxThresholds=64}={}){
 assert.ok(Number.isSafeInteger(maxThresholds)&&maxThresholds>=2&&maxThresholds<=256);
 assert.ok(rows.length&&new Set(rows.map(r=>r.word)).size===rows.length);
 assert.ok(rows.every(r=>r.full>0n&&r.anchor>=0n&&r.anchor<=r.full));
 assert.ok(special.every(([w,n])=>Number.isInteger(w)&&w>=2&&n>0n));
 const sorted=[...rows].sort((a,b)=>{
  const x=a.anchor*b.full-b.anchor*a.full;
  return x<0n?-1:x>0n?1:a.word<b.word?-1:a.word>b.word?1:0;
 });
 const A=rows.reduce((n,r)=>n+r.anchor,0n),F=rows.reduce((n,r)=>n+r.full,0n);
 const add=(n)=>{const m=new Map(special);if(n>0n)m.set(2,(m.get(2)??0n)+n);return [...m].sort((a,b)=>a[0]-b[0]);};
 const settle=add(A),required21=1n<<272n,required22=1n<<280n;
 // Compare both fixed-width rank capacities on a common integer scale.
 // First maximize the weaker normalized target, then total normalized mass.
 function evaluate(H,M){
  const {total}=debtCounts(opening,add(H),M,settle,22);
  const x=total[21]*required22,y=total[22]*required21;
  return {H,M,c21:total[21],c22:total[22],weak:x<y?x:y,sum:x+y};
 }
 const oldH=rows.reduce((n,r)=>n+(baselineEarly.has(r.word)?r.anchor:0n),0n);
 const oldM=rows.reduce((n,r)=>n+(!baselineEarly.has(r.word)?r.full:0n),0n);
 const baseline=evaluate(oldH,oldM);
 let best=baseline,cut=null;
 const n=sorted.length,thresholds=new Set(Array.from({length:Math.min(maxThresholds,n+1)},(_,i)=>Math.floor(i*n/(Math.min(maxThresholds,n+1)-1))));
 let H=A,M=0n,checked=0;
 for(let i=0;i<=n;i++){
  if(thresholds.has(i)){
   const candidate=evaluate(H,M);checked++;
   if(candidate.weak>best.weak||candidate.weak===best.weak&&candidate.sum>best.sum){best=candidate;cut=i;}
  }
  if(i<n){H-=sorted[i].anchor;M+=sorted[i].full;}
 }
 assert.ok(best.weak>=baseline.weak);
 const early=cut===null?new Set(rows.filter(r=>baselineEarly.has(r.word)).map(r=>r.word)):new Set(sorted.slice(cut).map(r=>r.word));
 const receipt=q=>({earlyMass:String(q.H),borrowMass:String(q.M),capacity21:String(q.c21),capacity22:String(q.c22),weakNormalizedNumerator:String(q.weak)});
 return {early,receipt:{strategy:cut===null?'original-partition':'target-ratio-threshold',cut,thresholdsEvaluated:checked,totalPairs:String(F),anchoredPairs:String(A),baseline:receipt(baseline),selected:receipt(best)}};
}
