// Structural proof-certificate recogniser for known reversible constructions.
// Not a proof assistant or a guarantee of interpreter execution resources.
import { canonicalJSON, DEFAULT_LIMITS } from './functional-ir.mjs';
import { compileGenome, SIZES } from './functional-genome.mjs';
import { makeSeed, MAPPINGS } from './functional-seeds.mjs';
import { founderCatalogue,makeExactLengthProgram,makeFullRadixProgram,makeDistinctProgram,makeMixedDistinctProgram,makeThemedSubsetProgram } from './functional-founders.mjs';
import { fallingFactorial } from './distinct-permutation.mjs';
import { NATIVE_BLOCK_MODES,makePayloadBlockProgram } from './payload-block-candidate.mjs';
import { BAND_VARIANTS,makeBandProgram } from './prefix-bands.mjs';
const programKey=p=>canonicalJSON(p);
const unproved=reason=>({status:'unproved',reason});
const caveat='Mathematical inverse construction only; not an independent proof of interpreter resources, memory quality or secret-backup security';
let patterns;
function knownPatterns(){
 if(!patterns){
  const found=new Map();
  for(const mapping of MAPPINGS)for(const checkBytes of [1,2,3,4,8]){
   const g=makeSeed({mapping,checkBytes});
   found.set(programKey(g.program),{family:'global-band',mapping,checkBytes});
  }
  for(const row of founderCatalogue().filter(r=>['exact-length','chunked','full-radix','distinct-blocks'].includes(r.family))){
   const g=row.build();
   const blockBytes=row.id.endsWith('-chunk-three')?3:row.id.endsWith('-chunk-four')?4:null;
   found.set(programKey(g.program),{family:row.family,checkBytes:4,blockBytes});
  }
  for(const variant of BAND_VARIANTS)for(const checkBytes of [1,4]){
   found.set(programKey(makeBandProgram({...variant,checkBytes})),{family:'prefix-optimal-band',variant:variant.id,checkBytes});
  }
  patterns=found;
 }
 return patterns;
}
// A resource-dependent schedule is not a fixed catalogue constant.
// Extract only literal positive integers from the declared table, then
// regenerate and match the ENTIRE AST. Never execute an unrecognised
// program to infer its proof pattern. Existing catalogue matches win.
function literalNat(x){
 if(x?.op!=='nat'||typeof x.value!=='string'||! /^(?:0|[1-9][0-9]*)$/.test(x.value)||x.value.length>4)throw Error('Nonliteral construction parameter');
 return Number(x.value);
}
function literalSchedule(program,name,{big=false}={}){
 let body=program.functions.find(f=>f.name===name)?.body;
 const values=[];
 for(const size of SIZES){
  if(body?.op!=='if'||body.test?.op!=='prim'||body.test.name!=='natEq'||body.test.args?.[0]?.op!=='var'||body.test.args[0].name!=='size'||literalNat(body.test.args[1])!==size)throw Error('Nonliteral schedule');
  if(big){const x=body.then;if(x?.op!=='nat'||typeof x.value!=='string'||! /^[1-9][0-9]{0,2465}$/.test(x.value))throw Error('Nonliteral capacity');values.push(x.value);}else values.push(literalNat(body.then));body=body.else;
 }
 if(literalNat(body)!==(big?1:0))throw Error('Nonliteral schedule default');
 return values;
}
function resourcePattern(program,key){
 try{
  if(!Array.isArray(program?.functions))return null;
  const has=n=>program.functions.some(f=>f.name===n);
  // Mixed-distinct and exact-length constructions support explicit checksum
  // widths; other resource-dependent arithmetic families retain 32 bits.
  if(has('orderThemed')&&has('mixCapacity')&&has('wordsFor')){
   const wordSchedule=literalSchedule(program,'wordsFor'),shortWords=literalNat(program.functions.find(f=>f.name==='shortWords').body),longWords=literalNat(program.functions.find(f=>f.name==='longWords').body);
   const literalText=name=>{const b=program.functions.find(f=>f.name===name)?.body;if(b?.op!=='text'||typeof b.value!=='string')throw Error('Nonliteral order table');return b.value;};
   const ordering={selectors:literalText('orderSelectors'),keys:literalText('orderKeys')};
   for(const multiplier of [1,5,17,65537])for(const placement of ['suffix','prefix']){
    if(programKey(makeThemedSubsetProgram({wordSchedule,shortWords,longWords,multiplier,placement,ordering}))===key)return {family:'themed-subset',checkBytes:4,shortWords,longWords};
   }
   return null;
  }
  if(has('mixCapacity')&&has('wordsFor')){
   const wordSchedule=literalSchedule(program,'wordsFor'),shortWords=literalNat(program.functions.find(f=>f.name==='shortWords').body),longWords=literalNat(program.functions.find(f=>f.name==='longWords').body);
   for(const checkBytes of [4,1,2,3])for(const multiplier of [1,5,17,65537])for(const placement of ['suffix','prefix']){
    if(programKey(makeMixedDistinctProgram({wordSchedule,shortWords,longWords,multiplier,placement,checkBytes}))===key)return {family:'mixed-distinct',checkBytes,shortWords,longWords};
   }
   for(const mode of NATIVE_BLOCK_MODES)if(programKey(makePayloadBlockProgram({wordSchedule,shortWords,longWords,mode}))===key)return {family:'mixed-distinct',checkBytes:4,shortWords,longWords,rankAllocation:mode};
   return null;
  }
  if(has('wordsFor')&&has('unmapRank')){
   const wordSchedule=literalSchedule(program,'wordsFor'),capacities=has('capacityFor')?literalSchedule(program,'capacityFor',{big:true}):null;
   for(const checkBytes of [4,1,2,3])for(const multiplier of [1,5,17,65537])for(const placement of ['suffix','prefix'])for(const spread of capacities===null?[false,true]:[true]){
    // A lower-width literal capacity table can be too small for a
    // different candidate width. Skip that candidate; do not abort the
    // complete structural search. All accepted ASTs still match exactly.
    if(capacities&&capacities.some((value,i)=>BigInt(value)<(1n<<BigInt(8*(SIZES[i]+checkBytes)))))continue;
    if(programKey(makeExactLengthProgram({wordSchedule,checkBytes,multiplier,placement,spread,capacities}))===key)return {family:'exact-length',checkBytes,...(capacities?{literalCapacity:true}:{})};
   }
  }
  if(has('blockWords')&&has('digitsFor')){
   const blockWords=literalNat(program.functions.find(f=>f.name==='blockWords').body),digitSchedule=literalSchedule(program,'digitsFor');
   for(const placement of ['suffix','prefix']){
    if(has('encodeRanks')&&programKey(makeDistinctProgram({blockWords,digitSchedule,placement}))===key)return {family:'distinct-blocks',checkBytes:4};
    if(has('encodeDigits')&&programKey(makeFullRadixProgram({blockWords,digitSchedule,checkBytes:4,placement}))===key)return {family:'full-radix',checkBytes:4};
   }
  }
 }catch{}
 return null;
}
function oneSentence(genome){
 const story=genome.resources.stories.find(s=>s.id==='story');
 return story?.states.length===2&&!story.states[0].accept&&story.states[0].edges.length>0&&story.states[0].edges.every(e=>e.to===1)&&story.states[1].accept&&story.states[1].edges.length===0;
}
const bits=x=>x.toString(2).length;
function safe(bound,arithmetic){
 return bound.maxChars<=DEFAULT_LIMITS.textChars&&bits(arithmetic)<=DEFAULT_LIMITS.natBits;
}
function verified(pattern,scheme,details){
 return {status:'construction-verified',scheme,checksumBits:pattern.checkBytes*8,payloadSizes:[...SIZES],...details,caveat};
}
export function verifyConstruction(genome){
 try{
  const key=programKey(genome.program),pattern=knownPatterns().get(key)??resourcePattern(genome.program,key);
  if(!pattern)return unproved('Arbitrary functional program; a checked proof is required');
  const c=compileGenome(genome),target=n=>1n<<BigInt((n+pattern.checkBytes)*8);
  if(pattern.family==='global-band'){
   const limit=SIZES.reduce((s,n)=>s+target(n),0n),bound=c.storyBounds('story',limit);
   if(bound.capacity<limit||!safe(bound,limit*bound.capacity+bound.capacity))return unproved('Construction exceeds conservative text or arithmetic bounds');
   const sizes=SIZES.map(size=>{
    const offset=c.run('offset',[BigInt(size)]).value,T=target(size);
    const end=pattern.mapping.startsWith('reverse')?offset:offset+T-1n;
    const rank=c.run('mapRank',[end]).value;
    return {size,maxWords:c.storyBounds('story',rank+1n).maxWords,frameCount:T.toString()};
   });
   return verified(pattern,'disjoint-frame-bands+exact-story-rank',{mapping:pattern.mapping,sizes,maxWords:bound.maxWords,maxCharsBound:bound.maxChars,capacity:bound.capacity.toString(),frameCount:limit.toString()});
  }
  if(pattern.family==='prefix-optimal-band'){
   // Check resource-dependent bounds against the exact independent host
   // capacity function, in addition to matching the complete program AST.
   let required=0n,previous=0n;
   const rows=[];
   for(const size of SIZES){
    const T=target(size);required+=T;
    const minBound=c.storyBounds('story',required);
    const lo=c.run('lower',[BigInt(size)]).value,hi=c.run('upper',[BigInt(size)]).value;
    const width=hi-lo;
    if(lo!==previous||width<T||hi>minBound.capacity||hi<required||!safe(minBound,(T+width)**2n))return unproved('Prefix band allocation or arithmetic bound failed');
    if(c.run('sizeAt',[lo]).value!==BigInt(size)||c.run('sizeAt',[hi-1n]).value!==BigInt(size))return unproved('Incorrect band size recovery');
    const bound=c.storyBounds('story',hi);
    if(bound.maxWords!==minBound.maxWords)return unproved('Nonoptimal prefix word bound');
    rows.push({size,maxWords:bound.maxWords,lower:lo.toString(),upper:hi.toString(),capacity:width.toString(),frameCount:T.toString()});previous=hi;
   }
   if(previous!==c.storyBounds('story',required).capacity)return unproved('Incomplete final band');
   return verified(pattern,'prefix-optimal-local-spread+affine-bijection',{variant:pattern.variant,sizes:rows,maxWords:Math.max(...rows.map(r=>r.maxWords))});
  }
  if(['mixed-distinct','themed-subset'].includes(pattern.family)){
   if(!oneSentence(genome))return unproved('Mixed permutation requires one-sentence resource');
   const a=pattern.shortWords,b=pattern.longWords;
   const left=c.exactBounds('story',BigInt(a)),right=c.exactBounds('story',BigInt(b)),A=left.capacity,B=right.capacity;
   if(A<1n||B<1n)return unproved('Both mixed scene domains must be nonempty');
   const rows=[],used=new Set();
   // Independently sum the count-group formula instead of using the
   // weighted permutation rank/unrank implementation as its own proof.
   function count(W){
    let sum=0n;
    for(let i=0;i*a<=W;i++){
     const j=(W-i*a)/b;if(!Number.isSafeInteger(j))continue;
     let choose=1n;for(let k=1;k<=i;k++)choose=choose*BigInt(j+k)/BigInt(k);
     if(pattern.family==='themed-subset'){
      let fi=1n,fj=1n;for(let k=2;k<=i;k++)fi*=BigInt(k);for(let k=2;k<=j;k++)fj*=BigInt(k);
      sum+=fallingFactorial(A,i)/fi*(fallingFactorial(B,j)/fj);
     }else sum+=choose*fallingFactorial(A,i)*fallingFactorial(B,j);
    }
    return sum;
   }
   for(const size of SIZES){
    const words=c.run('wordsFor',[BigInt(size)]).value,W=Number(words),limit=target(size),capacity=count(W);
    const maxChars=Math.ceil(W*Math.max(left.maxChars/a,right.maxChars/b));
    if(W<1||W>1024||used.has(words)||c.run('sizeFor',[words]).value!==BigInt(size)||capacity!==c.run('mixCapacity',[words]).value||
     capacity<limit||!safe({maxChars},(capacity+limit)**2n))return unproved('Mixed distinct capacity or resource bound failed');
    if(pattern.rankAllocation){
     const Q=1n<<32n,P=limit/Q,B=capacity/Q;
     if(B<P)return unproved('Insufficient complete tag blocks');
     // The fully matched AST implements either identity or floor(pB/P)Q+t;
     // the latter is injective since B>=P, and remapping the recovered
     // frame rejects all unused blocks. Same conservative bound as spread.
    }
    used.add(words);rows.push({size,maxWords:W,capacity:capacity.toString(),frameCount:limit.toString()});
   }
   return verified(pattern,pattern.family==='themed-subset'?'mixed-width-canonical-subset+spread':pattern.rankAllocation?'mixed-width-distinct-permutation+'+pattern.rankAllocation:'mixed-width-distinct-permutation+spread',{shortWords:a,longWords:b,shortRadix:A.toString(),longRadix:B.toString(),sizes:rows,maxWords:Math.max(...rows.map(r=>r.maxWords))});
  }
  if(pattern.family==='exact-length'){
   const rows=[],used=new Set();
   for(const size of SIZES){
    const words=c.run('wordsFor',[BigInt(size)]).value,limit=target(size),bound=c.exactBounds('story',words);
    if(used.has(words)||c.run('sizeFor',[words]).value!==BigInt(size)||bound.capacity<limit||(pattern.literalCapacity&&c.run('capacityFor',[BigInt(size)]).value!==bound.capacity)||!safe(bound,(limit+bound.capacity)**2n))return unproved('Exact-length schedule has insufficient or overlapping capacity');
    used.add(words);rows.push({size,maxWords:Number(words),capacity:bound.capacity.toString(),frameCount:limit.toString()});
   }
   return verified(pattern,'exact-length+affine-bijection+optional-spread',{sizes:rows,maxWords:Math.max(...rows.map(r=>r.maxWords))});
  }
  // Independent sentence blocks must remain exactly one sentence per digit.
  if(!oneSentence(genome))return unproved('Block construction requires one-sentence grammar');
  if(pattern.family==='chunked'){
   const k=pattern.blockBytes,limit=1n<<BigInt(k*8),bound=c.storyBounds('story',limit);
   const sizes=SIZES.map(size=>({size,blocks:Math.ceil((size+pattern.checkBytes+1)/k),maxWords:Math.ceil((size+pattern.checkBytes+1)/k)*bound.maxWords}));
   if(bound.capacity<limit||sizes.some(s=>s.blocks>DEFAULT_LIMITS.items||s.blocks*bound.maxChars>DEFAULT_LIMITS.textChars))return unproved('Chunk bounds exceeded');
   return verified(pattern,'power-of-two-sentence-blocks+canonical-padding',{blockBytes:k,sizes,maxWords:Math.max(...sizes.map(s=>s.maxWords))});
  }
  if(pattern.family==='full-radix'||pattern.family==='distinct-blocks'){
   const w=c.run('blockWords',[]).value,bound=c.exactBounds('story',w),radix=bound.capacity,used=new Set(),sizes=[];
   if(radix<2n)return unproved('Sentence radix below two');
   for(const size of SIZES){
    const digits=c.run('digitsFor',[BigInt(size)]).value;
    if(digits<1n||digits>1024n||used.has(digits)||c.run('sizeFor',[digits]).value!==BigInt(size))return unproved('Overlapping or invalid radix widths');
    const distinct=pattern.family==='distinct-blocks';
    const capacity=distinct?fallingFactorial(radix,Number(digits)):radix**digits,words=digits*w;
    const arithmetic=distinct?capacity*target(size)+capacity:capacity;
    if(capacity<target(size)||words>1024n||digits>BigInt(DEFAULT_LIMITS.items)||!safe({maxChars:Number(digits)*bound.maxChars},arithmetic))return unproved('Radix schedule capacity or resource bound exceeded');
    used.add(digits);sizes.push({size,digits:Number(digits),maxWords:Number(words),capacity:capacity.toString(),frameCount:target(size).toString()});
   }
   return verified(pattern,pattern.family==='distinct-blocks'?'distinct-sentence-partial-permutation+spread':'full-radix-positional-sentence-blocks',{radix:radix.toString(),blockWords:Number(w),sizes,maxWords:Math.max(...sizes.map(s=>s.maxWords))});
  }
  return unproved('Unknown construction');
 }catch(e){return unproved(String(e.message).slice(0,200));}
}
