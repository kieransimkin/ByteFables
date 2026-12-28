// Exact small partial-order arithmetic. Research only; no frozen codec changes.
import assert from 'node:assert/strict';

export function compileOrderConstraints(n,edges){
 assert.ok(Number.isInteger(n)&&n>=2&&n<=16,'Expected 2–16 distinct events');
 assert.ok(Array.isArray(edges)&&edges.length<=n*(n-1),'Invalid edges');
 const predecessors=Array(n).fill(0),seen=new Set();
 for(const e of edges){
  assert.ok(Array.isArray(e)&&e.length===2&&e.every(i=>Number.isInteger(i)&&i>=0&&i<n)&&e[0]!==e[1],'Invalid precedence edge');
  const [a,b]=e,key=a+':'+b;
  assert.ok(!seen.has(key),'Duplicate edge');seen.add(key);predecessors[b]|=1<<a;
 }
 const full=(1<<n)-1,memo=new Map([[full,1n]]);
 const available=(mask,i)=>!(mask&(1<<i))&&(predecessors[i]&mask)===predecessors[i];
 function countFrom(mask){
  if(memo.has(mask))return memo.get(mask);
  let total=0n;
  for(let i=0;i<n;i++)if(available(mask,i))total+=countFrom(mask|(1<<i));
  memo.set(mask,total);return total;
 }
 const count=countFrom(0),unrestricted=Array.from({length:n},(_,i)=>BigInt(i+1)).reduce((a,b)=>a*b,1n);
 function rank(order){
  assert.ok(Array.isArray(order)&&order.length===n&&new Set(order).size===n&&order.every(i=>Number.isInteger(i)&&i>=0&&i<n),'Invalid permutation');
  let mask=0,result=0n;
  for(const x of order){
   if(!available(mask,x))return null;
   for(let i=0;i<x;i++)if(available(mask,i))result+=countFrom(mask|(1<<i));
   mask|=1<<x;
  }
  return result;
 }
 function unrank(value){
  assert.ok(typeof value==='bigint'&&value>=0n&&value<count,'Rank outside order domain');
  let mask=0;const order=[];
  while(mask!==full){
   let picked=false;
   for(let i=0;i<n;i++)if(available(mask,i)){
    const c=countFrom(mask|(1<<i));
    if(value>=c){value-=c;continue;}
    order.push(i);mask|=1<<i;picked=true;break;
   }
   assert.ok(picked);
  }
  return order;
 }
 return Object.freeze({count,unrestricted,rank,unrank});
}

export function describeOrder(n,edges,order){
 const c=compileOrderConstraints(n,edges),rank=c.rank(order);
 // A cycle is conflicting evidence, not a maximally memorable narrative.
 if(c.count===0n)return {status:'cyclic',linearExtensions:'0',unrestricted:c.unrestricted.toString(),compatible:false,orderBitsLost:null,orderConstraintScore:null};
 const loss=Math.log2(Number(c.unrestricted))-Math.log2(Number(c.count));
 return {status:'acyclic',linearExtensions:c.count.toString(),unrestricted:c.unrestricted.toString(),compatible:rank!==null,
  orderBitsLost:loss,orderConstraintScore:rank===null?0:loss/Math.log2(Number(c.unrestricted))};
}
