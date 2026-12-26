// Combinadic ranks of unordered distinct subsets from two disjoint
// integer domains, with unequal per-item costs. Pure arithmetic.
const noop=()=>{};
function context(o){
 const maxBits=o.maxBits??8192,maxItems=o.maxItems??1024,spend=o.spend??noop;
 const bound=x=>{if(x.toString(2).length>maxBits)throw new RangeError('Subset integer exceeds bit budget');return x;};
 return {maxBits,maxItems,spend,bound};
}
function choose(n,k,c){
 if(k<0||BigInt(k)>n)return 0n;
 let r=1n;
 for(let j=1;j<=k;j++){c.spend(1);r=c.bound(r*(n-BigInt(j-1))/BigInt(j));}
 return r;
}
function plan(A,B,a,b,W,o){
 const c=context(o);
 if(typeof A!=='bigint'||typeof B!=='bigint'||A<1n||B<1n||!Number.isSafeInteger(a)||!Number.isSafeInteger(b)||a<2||b<=a||b>6||
 !Number.isSafeInteger(W)||W<1||W>1024||Math.floor(W/a)>c.maxItems)throw new RangeError('Invalid weighted subset domain');
 c.bound(A+B-1n);
 function coefficients(n,k){const xs=[1n];for(let i=1;i<=k;i++){c.spend(1);xs.push(BigInt(i)>n?0n:c.bound(xs[i-1]*(n-BigInt(i-1))/BigInt(i)));}return xs;}
 const left=coefficients(A,Math.floor(W/a)),right=coefficients(B,Math.floor(W/b)),groups=[];
 let cap=0n;
 for(let i=0;i*a<=W;i++){
  c.spend(1);const j=(W-i*a)/b;if(!Number.isInteger(j)||!left[i]||!right[j])continue;
  const size=c.bound(left[i]*right[j]);groups.push({i,j,x:left[i],y:right[j],offset:cap,size});cap=c.bound(cap+size);
 }
 return {c,groups,cap};
}
function rankSet(n,items,c){
 c.spend(1+items.length*items.length);const xs=[...items].sort((a,b)=>a<b?-1:a>b?1:0);let r=0n;
 for(let i=0;i<xs.length;i++){
  if(xs[i]<0n||xs[i]>=n||i&&xs[i]===xs[i-1])return null;
  r=c.bound(r+choose(xs[i],i+1,c));
 }
 return r;
}
function unrankSet(n,k,r,c){
 const xs=Array(k);let hi=n-1n;
 for(let i=k;i>=1;i--){
  let lo=BigInt(i-1),z=hi;
  while(lo<z){c.spend(1);const m=(lo+z+1n)/2n;if(choose(m,i,c)<=r)lo=m;else z=m-1n;}
  xs[i-1]=lo;r-=choose(lo,i,c);hi=lo-1n;
 }
 if(r!==0n)throw Error('Subset inverse invariant');
 return xs;
}
export function weightedSubsetCapacity(A,B,a,b,W,o={}){return plan(A,B,a,b,W,o).cap;}
export function rankWeightedSubset(A,B,a,b,W,items,o={}){
 const {c,groups}=plan(A,B,a,b,W,o);
 if(!Array.isArray(items)||items.length>c.maxItems)return null;
 const xs=[],ys=[];let cost=0;
 for(const x of items){c.spend(1);if(typeof x!=='bigint'||x<0n||x>=A+B)return null;if(x<A){xs.push(x);cost+=a;}else{ys.push(x-A);cost+=b;}}
 if(cost!==W)return null;
 const g=groups.find(g=>g.i===xs.length&&g.j===ys.length);if(!g)return null;
 const x=rankSet(A,xs,c),y=rankSet(B,ys,c);if(x===null||y===null)return null;
 return g.offset+x*g.y+y;
}
export function unrankWeightedSubset(A,B,a,b,W,r,o={}){
 const {c,groups,cap}=plan(A,B,a,b,W,o);
 if(typeof r!=='bigint'||r<0n||r>=cap)return null;
 const g=groups.find(g=>r>=g.offset&&r<g.offset+g.size);r-=g.offset;
 return [...unrankSet(A,g.i,r/g.y,c),...unrankSet(B,g.j,r%g.y,c).map(x=>x+A)];
}
