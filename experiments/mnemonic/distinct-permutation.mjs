// Exact ordered sampling without replacement from an integer domain.
// Lexicographic rank: mixed-radix digits C, C-1, ..., C-k+1.
// No array of size C is ever materialized.
const noop=()=>{};
function check(radix,length,maxItems){
 if(typeof radix!=='bigint'||radix<0n||!Number.isSafeInteger(length)||length<0||length>maxItems)throw new RangeError('Invalid permutation domain');
}
function bound(x,maxBits){
 if(x.toString(2).length>maxBits)throw new RangeError('Permutation integer exceeds bit budget');
 return x;
}
export function fallingFactorial(radix,length,{maxBits=8192,maxItems=1024,spend=noop}={}){
 check(radix,length,maxItems);bound(radix,maxBits);
 if(BigInt(length)>radix)return 0n;
 let count=1n;
 for(let i=0;i<length;i++){spend(1);count=bound(count*(radix-BigInt(i)),maxBits);}
 return count;
}
export function unrankDistinct(radix,length,rank,options={}){
 const {maxItems=1024,spend=noop}=options;
 check(radix,length,maxItems);
 const capacity=fallingFactorial(radix,length,options);
 if(typeof rank!=='bigint'||rank<0n||rank>=capacity)return null;
 const digits=Array(length);
 for(let i=length-1;i>=0;i--){
  spend(1);const base=radix-BigInt(i);digits[i]=rank%base;rank/=base;
 }
 const used=[],out=[];
 for(let i=0;i<length;i++){
  let value=digits[i],position=0;
  // Select the digit-th remaining integer by skipping sorted used values.
  spend(1+used.length);
  while(position<used.length&&used[position]<=value){value++;position++;}
  if(value>=radix)throw Error('Internal permutation unrank invariant');
  used.splice(position,0,value);out.push(value);
 }
 return out;
}
export function rankDistinct(radix,values,{maxBits=8192,maxItems=1024,spend=noop}={}){
 if(!Array.isArray(values))throw new RangeError('Invalid permutation list');
 check(radix,values.length,maxItems);bound(radix,maxBits);
 if(BigInt(values.length)>radix)return null;
 const used=[];let rank=0n;
 for(let i=0;i<values.length;i++){
  const value=values[i];if(typeof value!=='bigint'||value<0n||value>=radix)return null;
  spend(1+used.length);let position=0;
  while(position<used.length&&used[position]<value)position++;
  if(position<used.length&&used[position]===value)return null;
  const digit=value-BigInt(position);
  rank=bound(rank*(radix-BigInt(i))+digit,maxBits);
  used.splice(position,0,value);
 }
 return rank;
}
