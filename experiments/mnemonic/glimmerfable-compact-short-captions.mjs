// Exact single-rectangle sublanguage search for compact short openings.
import assert from 'node:assert/strict';
const ceil=(n,d)=>(n+d-1n)/d;
const cmp=(a,b)=>a<b?-1:a>b?1:0;
export function compactCaptions({captionRows,used,cues,required,scores,budget}){
 assert.ok(captionRows instanceof Map&&used instanceof Set&&Array.isArray(cues)&&typeof required==='bigint'&&required>=0n&&Number.isSafeInteger(budget)&&budget>=0);
 const reserved=new Set([...used,...cues]),groups=new Map(),memo=new Map();
 const order=(a,b)=>(scores.get(b)??0)-(scores.get(a)??0)||cmp(a,b);
 if(!required)return {feasible:true,captions:[],rows:new Map(),capacity:0n,tokens:0,buckets:0};
 for(const [root,ws] of captionRows){
  if(reserved.has(root)||!ws.length)continue;
  if(!memo.has(ws)){
   assert.equal(new Set(ws).size,ws.length);
   memo.set(ws,JSON.stringify([...ws].sort()));
  }
  const signature=memo.get(ws);
  if(!groups.has(signature))groups.set(signature,[]);
  groups.get(signature).push(root);
 }
 let best=null,maxCapacity=0n;
 // For each exact suffix-equivalence bucket, enumerate root counts.
 // For fixed r the smallest permissible head count is ceil(required/r).
 // This proves the minimum serialized token count within this family.
 for(const [sig,roots] of groups){
  const heads=JSON.parse(sig),R=Math.min(65536,roots.length),H=Math.min(65536,heads.length);
  for(let n=1;n<=Math.min(R,budget-1);n++){
   const hMax=Math.min(H,budget-n),mass=BigInt(n)*BigInt(hMax);
   if(mass>maxCapacity)maxCapacity=mass;
  }
  for(let n=1;n<=R;n++){
   const h=ceil(required,BigInt(n));if(h>BigInt(H))continue;
   const tokens=n+Number(h),capacity=BigInt(n)*h;
   if(!best||tokens<best.tokens||tokens===best.tokens&&(capacity<best.capacity||capacity===best.capacity&&(cmp(sig,best.sig)<0||sig===best.sig&&n<best.n)))
    best={sig,roots,heads,n,h:Number(h),tokens,capacity};
  }
 }
 if(!best||best.tokens>budget)return {feasible:false,reason:best?'token-budget':'single-rectangle-capacity',minimumTokens:best?.tokens??null,maxCapacity:String(maxCapacity),buckets:groups.size};
 const roots=[...best.roots].sort(order).slice(0,best.n),heads=[...best.heads].sort(order).slice(0,best.h).sort();
 const rows=new Map(roots.map(root=>[root,heads]));
 return {feasible:true,captions:roots.map(word=>({word,suffixCount:heads.length})),rows,capacity:best.capacity,tokens:best.tokens,buckets:groups.size,minimumTokens:best.tokens,maxCapacity:String(maxCapacity)};
}
