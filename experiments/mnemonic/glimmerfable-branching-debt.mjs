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
