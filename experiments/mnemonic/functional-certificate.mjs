// Structural proof-certificate recogniser for the known rank constructions.
// Not a proof assistant, and not a security or production-approval gate.
import { canonicalJSON, DEFAULT_LIMITS } from './functional-ir.mjs';
import { compileGenome, SIZES } from './functional-genome.mjs';
import { makeSeed, MAPPINGS } from './functional-seeds.mjs';

const programKey=p=>canonicalJSON(p);
let patterns;
function knownPatterns(){
 if(!patterns){
  patterns=new Map();
  for(const mapping of MAPPINGS)for(const checkBytes of [1,2,4,8]){
   const g=makeSeed({mapping,checkBytes});
   patterns.set(programKey(g.program),{mapping,checkBytes});
  }
 }
 return patterns;
}
export function verifyConstruction(genome){
 try{
  const pattern=knownPatterns().get(programKey(genome.program));
  if(!pattern)return {status:'unproved',reason:'Arbitrary functional program; a checked proof is required'};
  const compiled=compileGenome(genome);
  const limit=SIZES.reduce((s,n)=>s+(1n<<BigInt((n+pattern.checkBytes)*8)),0n);
  const bound=compiled.storyBounds('story',limit);
  if(bound.capacity<limit||bound.maxChars>DEFAULT_LIMITS.textChars||(limit*bound.capacity+bound.capacity).toString(2).length>DEFAULT_LIMITS.natBits)
   return {status:'unproved',reason:'Construction exceeds conservative text or arithmetic bounds'};
  return {status:'construction-verified',scheme:'disjoint-frame-bands+exact-story-rank',mapping:pattern.mapping,checksumBits:pattern.checkBytes*8,
    payloadSizes:[...SIZES],maxWords:bound.maxWords,maxCharsBound:bound.maxChars,capacity:bound.capacity.toString(),frameCount:limit.toString(),
    caveat:'Mathematical inverse construction only; not an independent proof of interpreter resources, memory quality or secret-backup security'};
 }catch(e){return {status:'unproved',reason:String(e.message).slice(0,200)};}
}
