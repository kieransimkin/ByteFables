// Exact arithmetic planning study; no new grammar or genome is constructed.
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {readFileSync,writeFileSync} from 'node:fs';
import {join} from 'node:path';
import {pathToFileURL} from 'node:url';
import {capacityAt} from './glimmerfable-grounded-frequency-frontier.mjs';
export const DOMAIN='BFL-glimmerfable-density-headroom/1';
const sha=x=>createHash('sha256').update(x).digest('hex');
const WIDTHS=[8,16,24,32],SIZES=[32,33],SCHEDULES=[[20,21],[21,22],[22,23],[23,24],[24,25]];
const ceilDiv=(a,b)=>(a+b-1n)/b;
const max=(a,b)=>a>b?a:b;
export function checksumHeadroom(capacity,size){
 assert.ok(typeof capacity==='bigint'&&capacity>=0n&&Number.isInteger(size)&&size>0);
 return capacity===0n?null:capacity.toString(2).length-1-8*size;
}
export function tailPairs(words){
 assert.ok(Number.isInteger(words)&&words>=2);
 return (words-(words%2?3:2))/2;
}
// The pair-count capacity polynomial is homogeneous of degree n in A,F,H,M.
// Scale all four masses by the SAME hypothetical rational factor p/1000.
// This is a mathematical requirement, not a claim of realizable grammars.
export function minimumTailScale(capacities,words,targets){
 assert.ok(capacities.length===words.length&&words.length===targets.length&&words.length>0);
 assert.ok(capacities.every(c=>typeof c==='bigint'&&c>=0n));
 assert.ok(targets.every(t=>typeof t==='bigint'&&t>0n));
 const degrees=words.map(tailPairs);
 if(capacities.some((c,i)=>c===0n||degrees[i]===0&&c<targets[i]))return null;
 const feasible=p=>capacities.every((c,i)=>c*p**BigInt(degrees[i])>=targets[i]*1000n**BigInt(degrees[i]));
 // For p>=1000 and n>=1, (p/1000)^n >= p/1000.
 // The largest linear requirement is therefore a proven feasible upper
 // bound regardless of target size. Zero-degree rows were checked above.
 let lo=999n,hi=capacities.reduce((bound,c,i)=>degrees[i]===0?bound:max(bound,ceilDiv(1000n*targets[i],c)),1000n);
 assert.ok(feasible(hi));
 while(hi-lo>1n){const mid=(lo+hi)/2n;if(feasible(mid))hi=mid;else lo=mid;}
 assert.ok(feasible(hi));assert.ok(hi===1000n||!feasible(hi-1n));
 return hi.toString();
}
export function measure(opening,mass,mode,words,bits){
 assert.ok(words.length===2&&words[0]<words[1]&&WIDTHS.includes(bits));
 assert.ok(opening.length===2&&opening.every(x=>typeof x==='bigint'&&x>0n));
 assert.ok(mass.length===4&&mass.every(x=>typeof x==='bigint'&&x>=0n));
 const targets=SIZES.map(size=>1n<<BigInt(size*8+bits));
 const capacities=words.map(w=>capacityAt(opening,...mass,mode,w));
 const headroom=capacities.map((c,i)=>checksumHeadroom(c,SIZES[i]));
 // Required per-scene radices if only openings change; each parity may
 // appear more than once, in which case use the maximum requirement.
 const required=[...opening];
 for(const [i,w] of words.entries()){
  const parity=w%2,c=capacities[i];
  if(c===0n)return {words,bits,capacities:capacities.map(String),headroom,feasible:false,requiredOpening:null,openingScaleMilli:null,tailScaleMilli:null};
  assert.equal(c%opening[parity],0n);
  required[parity]=max(required[parity],ceilDiv(targets[i],c/opening[parity]));
 }
 const openingScaleMilli=required.map((n,i)=>ceilDiv(1000n*n,opening[i]).toString());
 return {words,bits,capacities:capacities.map(String),headroom,feasible:capacities.every((c,i)=>c>=targets[i]),requiredOpening:required.map(String),openingScaleMilli,tailScaleMilli:minimumTailScale(capacities,words,targets)};
}
export function audit(root){
 const records=[],sources=[],controls=new Map();
 for(const bits of WIDTHS){
  const raw=readFileSync(join(root,String(bits),'report.json')),report=JSON.parse(raw);
  assert.equal(report.schema,'BFL-glimmerfable-syllable-budget/1');assert.equal(report.bits,bits);assert.equal(report.results.length,4);assert.equal(report.selectedModel,null);assert.equal(report.finalModelEligible,false);
  sources.push({bits,run:53150102812,sha256:sha(raw)});
  for(const arm of report.results){
   assert.equal(arm.status,'canonical-and-words-only-passed');assert.equal(arm.proof.status,'unambiguous');assert.equal(arm.certificate.status,'construction-verified');assert.equal(arm.certificate.checksumBits,bits);
   const opening=arm.openingRadices.map(BigInt),selected=arm.syllableFrontier.find(r=>r.cap===arm.cap).selected.mass.map(BigInt),full=arm.syllableFrontier.find(r=>r.cap===6).mass.map(BigInt);
   for(const [i,size] of SIZES.entries()){
    const w=arm.schedule[i],cert=arm.certificate.sizes.find(r=>r.size===size);
    assert.equal(capacityAt(opening,...selected,arm.mode,w).toString(),cert.capacity);
   }
   assert.equal(capacityAt(opening,...selected,arm.mode,22).toString(),arm.capacity22);
   assert.ok(selected.every((n,i)=>n<=full[i]));
   const key=arm.policy+'/'+arm.mode,signature=JSON.stringify({opening:opening.map(String),full:full.map(String)});
   if(controls.has(key))assert.equal(controls.get(key),signature);
   else controls.set(key,signature);
   const rows=SCHEDULES.flatMap(words=>WIDTHS.map(targetBits=>({selected:measure(opening,selected,arm.mode,words,targetBits),unfiltered:measure(opening,full,arm.mode,words,targetBits)})));
   records.push({sourceBits:bits,policy:arm.policy,mode:arm.mode,genomeId:arm.id,sourceSchedule:arm.schedule,cap:arm.cap,floor:arm.floor,opening:opening.map(String),selectedMass:selected.map(String),unfilteredMass:full.map(String),rows});
  }
 }
 assert.equal(records.length,16);assert.equal(controls.size,4);
 return {schema:DOMAIN,sources,records,selectedModel:null,finalModelEligible:false,humanMemorabilityMeasured:false,limitations:'Exact conditional capacity arithmetic for fixed parity opening and grounding gate family. Unfiltered controls retain frozen gate partition, vocabulary and openings. Opening-only and uniform tail scaling are mathematical requirements, not constructed resources. Integer bit headroom is not a qualified non-byte checksum implementation. No recovery or human recall claim.'};
}
function main(){
 const [root,out]=process.argv.slice(2);assert.ok(root&&out);
 const result=audit(root);writeFileSync(out,JSON.stringify(result,null,2)+'\n',{flag:'wx'});
 console.log(JSON.stringify({records:result.records.filter(r=>r.sourceBits===8).map(r=>({policy:r.policy,mode:r.mode,sourceSchedule:r.sourceSchedule,rows:r.rows.filter(x=>x.unfiltered.words[0]>=21&&x.unfiltered.words[0]<=22&&[16,24].includes(x.unfiltered.bits))}))},null,2));
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href)main();
