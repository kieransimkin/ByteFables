// Pure exact combinatorial ranks of ordered, nonrepeating items from
// two disjoint integer domains, with unequal item widths and fixed total
// cost. A item IDs are [0,A), B IDs [A,A+B). No domain-size arrays.
// This module does not know text, checksums, payloads or codebooks.
import {rankDistinct,unrankDistinct} from './distinct-permutation.mjs';
const noop=()=>{};
function plan(A,B,wa,wb,W,options={}){
 const maxBits=options.maxBits??8192,maxItems=options.maxItems??1024,spend=options.spend??noop;
 if(typeof A!=='bigint'||typeof B!=='bigint'||A<1n||B<1n||!Number.isSafeInteger(wa)||!Number.isSafeInteger(wb)||wa<2||wb<=wa||wb>6||
 !Number.isSafeInteger(W)||W<1||W>1024||Math.floor(W/wa)>maxItems)throw new RangeError('Invalid weighted permutation domain');
 function bounded(n){if(n.toString(2).length>maxBits)throw new RangeError('Weighted permutation integer exceeds bit budget');return n;}
 bounded(A+B-1n);
 function powers(C,n){const out=[1n];for(let i=0;i<n;i++){spend(1);out.push(out[i]===0n||BigInt(i)>=C?0n:bounded(out[i]*(C-BigInt(i))));}return out;}
 const pa=powers(A,Math.floor(W/wa)),pb=powers(B,Math.floor(W/wb));
 const groups=[];let capacity=0n;
 for(let a=0;a*wa<=W;a++){
  spend(1);const rem=W-a*wa;if(rem%wb)continue;const b=rem/wb;
  if(pa[a]===0n||pb[b]===0n)continue;
  const k=Math.min(a,b);let patterns=1n;
  for(let j=1;j<=k;j++){spend(1);patterns=bounded(patterns*BigInt(a+b-k+j)/BigInt(j));}
  const count=bounded(patterns*pa[a]*pb[b]);
  groups.push({a,b,patterns,pa:pa[a],pb:pb[b],offset:capacity,count});
  capacity=bounded(capacity+count);
 }
 return {groups,capacity,spend,maxBits,maxItems};
}
export function weightedDistinctCapacity(A,B,wa,wb,W,options={}){
 return plan(A,B,wa,wb,W,options).capacity;
}
// Within a count group, rank the binary class-interleaving pattern in
// lexicographic order (A before B), then the two independent partial
// permutations. Counts of patterns starting with A are C(n,a)*a/n.
function interleave(g,rank,xs,ys,spend){
 let a=g.a,b=g.b,p=g.patterns,i=0,j=0;const out=[];
 while(a+b){
  spend(1);const left=p*BigInt(a)/BigInt(a+b);
  if(rank<left){out.push(xs[i++]);a--;p=left;}
  else{rank-=left;out.push(ys[j++]);b--;p-=left;}
 }
 if(rank!==0n)throw Error('Internal interleaving invariant');
 return out;
}
export function unrankWeightedDistinct(A,B,wa,wb,W,rank,options={}){
 const p=plan(A,B,wa,wb,W,options);
 if(typeof rank!=='bigint'||rank<0n||rank>=p.capacity)return null;
 const g=p.groups.find(g=>rank>=g.offset&&rank<g.offset+g.count);
 if(!g)throw Error('Internal weighted permutation group invariant');
 const r=rank-g.offset,rb=r%g.pb,rest=r/g.pb,ra=rest%g.pa,pattern=rest/g.pa;
 const xs=unrankDistinct(A,g.a,ra,options),ys=unrankDistinct(B,g.b,rb,options);
 if(xs===null||ys===null)throw Error('Internal weighted permutation rank invariant');
 return interleave(g,pattern,xs,ys.map(y=>y+A),p.spend);
}
export function rankWeightedDistinct(A,B,wa,wb,W,items,options={}){
 const p=plan(A,B,wa,wb,W,options);
 if(!Array.isArray(items)||items.length>p.maxItems)return null;
 const xs=[],ys=[],pattern=[];let words=0;
 for(const id of items){
  p.spend(1);
  if(typeof id!=='bigint'||id<0n||id>=A+B)return null;
  if(id<A){xs.push(id);pattern.push(0);words+=wa;}
  else{ys.push(id-A);pattern.push(1);words+=wb;}
 }
 if(words!==W)return null;
 const g=p.groups.find(g=>g.a===xs.length&&g.b===ys.length);if(!g)return null;
 const ra=rankDistinct(A,xs,options),rb=rankDistinct(B,ys,options);
 if(ra===null||rb===null)return null;
 let a=g.a,b=g.b,n=g.patterns,r=0n;
 for(const tag of pattern){
  p.spend(1);const left=n*BigInt(a)/BigInt(a+b);
  if(tag===0){a--;n=left;}
  else{b--;r+=left;n-=left;}
 }
 const rank=g.offset+(r*g.pa+ra)*g.pb+rb;
 if(rank>=g.offset+g.count)throw Error('Internal weighted permutation group rank invariant');
 return rank;
}
