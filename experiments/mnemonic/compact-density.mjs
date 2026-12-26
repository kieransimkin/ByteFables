// Exact upper bound for repeated, punctuated sequences of accepted clauses.
export function compactCapacity(rows,W,{through=false,pairs=null}={}){
 if(!Number.isSafeInteger(W)||W<1||W>1024||!Array.isArray(rows)||!rows.length||rows.some(r=>!Number.isSafeInteger(r.words)||r.words<2||r.words>6||typeof r.capacity!=='bigint'||r.capacity<0n)||new Set(rows.map(r=>r.words)).size!==rows.length||pairs!==null&&(typeof pairs!=='bigint'||pairs<0n||!rows.some(r=>r.words===2)))throw Error('Invalid capacity domain');
 const d=[1n];for(let w=1;w<=W;w++)d.push(rows.reduce((n,r)=>n+(r.words<=w?(r.words===2&&pairs!==null?pairs:r.capacity)*d[w-r.words]:0n),0n));
 return through?d.slice(1).reduce((a,b)=>a+b,0n):d[W];
}
export function requiredMixedPairs(rows,W,bits,{through=true}={}){
 if(!Number.isSafeInteger(bits)||bits<1||bits>2304||!Number.isSafeInteger(W)||W<2||!rows.some(r=>r.words===2))throw Error('Invalid target');
 const target=1n<<BigInt(bits),capacity=pairs=>compactCapacity(rows,W,{through,pairs});
 if(capacity(0n)>=target)return 0n;
 let lo=0n,hi=1n<<BigInt(bits);
 if(capacity(hi)<target)return null;
 while(lo<hi){const mid=(lo+hi)/2n;if(capacity(mid)>=target)hi=mid;else lo=mid+1n;}
 return lo;
}
