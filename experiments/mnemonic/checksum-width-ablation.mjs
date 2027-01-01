// Public synthetic research only. Never provide real wallet entropy.
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {readFileSync,writeFileSync,mkdirSync} from 'node:fs';
import {join} from 'node:path';
import {pathToFileURL} from 'node:url';
import {compileGenome,SIZES,LARGE_SCHEMA} from './functional-genome.mjs';
import {makeSeed} from './functional-seeds.mjs';
import {makeMixedDistinctProgram,makeFixedSeed} from './functional-founders.mjs';
import {verifyConstruction} from './functional-certificate.mjs';
import {canonicalJSON} from './functional-ir.mjs';
import {weightedDistinctCapacity} from './weighted-permutation.mjs';
import {createMixedWordLayout} from './mixed-word-layout.mjs';
import {createPayloadUniqueWordLayout} from './payload-unique-word-layout.mjs';
import {sceneResources} from './glimmerfable-vivid-role-objects.mjs';
import {counts,traceFor} from './glimmerfable-bass-ben-stories.mjs';

export const BASE_ID='b1ad50b6012e86e34be2640263f71c61072343097f49f2694a95c284a7f5b117';
export const WIDTHS=Object.freeze([8,16,24,32]);
const sha=x=>createHash('sha256').update(x).digest('hex');
const sample=(domain,size,i)=>Array.from({length:Math.ceil(size/32)},(_,j)=>sha('BFL-checksum-width-ablation/1:'+domain+':'+size+':'+i+':'+j)).join('').slice(0,size*2);
const flat=t=>t.toLowerCase().replaceAll('.','');
export function minimumSchedule(capacity,bits){
 assert.ok(WIDTHS.includes(bits));
 let prev=0;
 return SIZES.map(size=>{
  const target=1n<<BigInt(8*size+bits);let words=prev+1;
  while(words<=1024&&capacity(words)<target)words++;
  assert.ok(words<=1024);prev=words;return words;
 });
}
export function mixedVariant(frozen,bits){
 assert.ok(WIDTHS.includes(bits));
 const c=compileGenome(frozen),cert=verifyConstruction(frozen);
 assert.equal(c.id,BASE_ID);assert.equal(cert.status,'construction-verified');
 assert.equal(cert.checksumBits,32);assert.equal(cert.scheme,'mixed-width-distinct-permutation+spread');
 assert.equal(cert.shortWords,2);assert.equal(cert.longWords,3);
 const wordSchedule=cert.sizes.map(s=>s.maxWords);
 let genes;
 for(const multiplier of [1,5,17,65537])for(const placement of ['prefix','suffix']){
  const g={shortWords:2,longWords:3,multiplier,placement};
  if(canonicalJSON(makeMixedDistinctProgram({wordSchedule,...g}))===canonicalJSON(frozen.program)){
   assert.equal(genes,undefined);genes=g;
  }
 }
 assert.ok(genes,'Frozen AST not recognised; do not substitute a different baseline');
 const A=BigInt(cert.shortRadix),B=BigInt(cert.longRadix),capacity=w=>weightedDistinctCapacity(A,B,2,3,w);
 const schedule=minimumSchedule(capacity,bits);
 const genome={...frozen,program:makeMixedDistinctProgram({wordSchedule:schedule,...genes,checkBytes:bits/8})};
 if(bits===32)assert.equal(canonicalJSON(genome),canonicalJSON(frozen));
 else assert.notEqual(compileGenome(genome).id,BASE_ID);
 return {genome,genes,schedule,radices:[A.toString(),B.toString()]};
}
export function compositionCount(w){
 assert.ok(Number.isInteger(w)&&w>=0&&w<=1024);
 const d=[1n];
 for(let i=1;i<=w;i++)d.push((d[i-2]??0n)+(d[i-3]??0n));
 return d[w];
}
function checked(genome,bits,schedule){
 const cert=verifyConstruction(genome);
 assert.equal(cert.status,'construction-verified',JSON.stringify(cert));assert.equal(cert.checksumBits,bits);
 assert.deepEqual(cert.sizes.map(x=>x.maxWords),schedule);
 const c=compileGenome(genome);
 for(const size of SIZES){
  for(const payload of ['00'.repeat(size),'ff'.repeat(size),sample('boundary',size,0)]){
   const e=c.run('encode',[payload]).value;assert.equal(e.tag,'some');
   assert.equal(e.value.split(' ').length,schedule[SIZES.indexOf(size)]);
   assert.deepEqual(c.run('decode',[e.value]).value,{tag:'some',value:payload});
  }
 }
 return {c,cert};
}
function tally(row,r,original){
 row.trials++;
 if(r.tag==='none')row.rejected++;
 else {assert.equal(r.tag,'some');row[r.value===original?'acceptedSame':'acceptedWrong']++;}
}
function counter(){return {trials:0,rejected:0,acceptedSame:0,acceptedWrong:0};}
function classify(layout,t,original,row){
 const x=layout.inspect(t);row.statuses[x.status]=(row.statuses[x.status]??0)+1;
 if(x.status==='unique-payload')row[x.payload===original?'acceptedSame':'acceptedWrong']++;
 row.maxParses=Math.max(row.maxParses,x.parseCount??x.parseCountLowerBound??0);
 return x;
}
export function runAblation(frozen,bits,{samples=256,frameTrials=512}={}){
 assert.ok(WIDTHS.includes(bits)&&Number.isInteger(samples)&&samples>0&&samples<=1024&&Number.isInteger(frameTrials)&&frameTrials>0&&frameTrials<=4096);
 const base=canonicalJSON(frozen),v=mixedVariant(frozen,bits),{c,cert}=checked(v.genome,bits,v.schedule);
 const strict=createMixedWordLayout(v.genome,{checksumBits:bits}),layout=createPayloadUniqueWordLayout(v.genome,{checksumBits:bits});
 const report=[];
 for(const size of [32,33]){
  const words=v.schedule[SIZES.indexOf(size)],row={size,words,samples,strictStatuses:{},recovery:{statuses:{},acceptedSame:0,acceptedWrong:0,maxParses:0},mutations:{},flatMutations:{},randomFrame:{trials:0,accepted:0,tagMatches:0}};
  for(let i=0;i<samples;i++){
   const payload=sample('paired',size,i),donor=sample('donor',size,i),text=c.run('encode',[payload]).value.value;
   assert.deepEqual(c.run('decode',[text]).value,{tag:'some',value:payload});
   const f=flat(text),s=strict.inspect(f);
   assert.ok(['unique','ambiguous'].includes(s.status));row.strictStatuses[s.status]=(row.strictStatuses[s.status]??0)+1;
   const intact=classify(layout,f,payload,row.recovery);
   assert.ok(['unique-payload','payload-ambiguous','budget'].includes(intact.status));
   if(intact.status==='unique-payload')assert.equal(intact.payload,payload,'Intact input silently changed payload');
   const clauses=text.slice(0,-1).split('. '),other=c.run('encode',[donor]).value.value.slice(0,-1).split('. ');
   const cs=[...clauses];[cs[0],cs[1]]=[cs[1],cs[0]];
   const candidates=[['clause-transposition',cs.join('. ')+'.']];
   const replacement=other.find(x=>x!==clauses[0]&&x.split(' ').length===clauses[0].split(' ').length&&!clauses.includes(x));
   if(replacement)candidates.push(['clause-substitution',[replacement,...clauses.slice(1)].join('. ')+'.']);
   const ws=f.split(' '),k=ws.findIndex((w,j)=>j>0&&w!==ws[j-1]);
   assert.ok(k>0);const swap=[...ws];[swap[k-1],swap[k]]=[swap[k],swap[k-1]];
   const changed=[...ws];changed[0]=flat(c.run('encode',[donor]).value.value).split(' ').find(w=>w!==ws[0]);
   const wordTests=[['word-transposition',swap.join(' ')],['word-substitution',changed.join(' ')],['word-deletion',ws.slice(1).join(' ')],['word-insertion',[ws[0],...ws].join(' ')]];
   for(const [name,t] of candidates){
    const m=row.mutations[name]??=counter();tally(m,c.run('decode',[t]).value,payload);
    wordTests.push(['flat-'+name,flat(t)]);
   }
   for(const [name,t] of wordTests){
    const m=row.flatMutations[name]??={trials:0,statuses:{},acceptedSame:0,acceptedWrong:0,maxParses:0};
    m.trials++;classify(layout,t,payload,m);
   }
  }
  // Sample grammar-valid aligned frames with independently sampled tag bits.
  // This isolates checksum acceptance from malformed grammar and rank gaps.
  for(let i=0;i<frameTrials;i++){
   const payload=sample('frame-payload',size,i),tag=sample('independent-tag',bits/8,i);
   const expected=createHash('sha256').update('BFL/0:'+c.id,'ascii').update(Buffer.from(payload,'hex')).digest('hex').slice(0,bits/4);
   assert.equal(c.run('checksum',[payload]).value,expected);
   const frame=v.genes.placement==='prefix'?tag+payload:payload+tag;
   const rank=c.run('mapRank',[BigInt(size),BigInt('0x'+frame)]).value;
   const e=c.run('mixUnrank',[BigInt(words),rank]).value;assert.equal(e.tag,'some');
   const result=c.run('decode',[e.value]).value,match=tag===expected;
   row.randomFrame.trials++;if(match)row.randomFrame.tagMatches++;
   if(result.tag==='some'){row.randomFrame.accepted++;assert.equal(result.value,payload);}
   assert.equal(result.tag==='some',match);
  }
  row.compositionUpperBound=compositionCount(words).toString();
  report.push(row);
 }
 assert.equal(canonicalJSON(frozen),base,'Frozen input changed');
 return {family:'NubFable',id:c.id,certificate:cert,radices:v.radices,genes:v.genes,schedule:v.schedule,observed:report};
}
export function adventureAblation(bits){
 const resource=sceneResources(),dp=counts(resource,512),schedule=minimumSchedule(w=>dp[w]??0n,bits);
 const genome=makeFixedSeed({source:{...makeSeed({checkBytes:4}),schema:LARGE_SCHEMA,resources:resource},checkBytes:bits/8,placement:'prefix',multiplier:17,spread:true,literalCapacity:true});
 const {c,cert}=checked(genome,bits,schedule),trace=traceFor(resource);
 for(const size of [32,33])for(let i=0;i<16;i++){
  const payload=sample('paired',size,i),t=c.run('encode',[payload]).value;
  assert.equal(t.tag,'some');assert.ok(trace(t.value));assert.deepEqual(c.run('decode',[t.value]).value,{tag:'some',value:payload});
 }
 return {family:'GlimmerFable',id:c.id,certificate:cert,schedule,roundtrips:44,nearBip39: schedule[0]<=30&&schedule[1]<=31,limitation:'Canonical adventure roundtrips only; compact punctuation-free adapters do not apply.'};
}
function main(){
 const [input,out,width]=process.argv.slice(2),bits=Number(width);assert.ok(input&&out&&WIDTHS.includes(bits));
 const raw=readFileSync(input),frozen=JSON.parse(raw);
 const compact=runAblation(frozen,bits),adventure=adventureAblation(bits);
 const report={schema:'BFL-checksum-width-ablation/1',checksumBits:bits,baseId:BASE_ID,baseSha256:sha(raw),compact,adventure,selectedModel:null,productionApproved:false,humanMemorabilityMeasured:false};
 mkdirSync(out,{recursive:true});writeFileSync(join(out,'report.json'),JSON.stringify(report,null,2)+'\n',{flag:'wx'});
 console.log(JSON.stringify({bits,compact:{id:compact.id,schedule:compact.schedule,observed:compact.observed},adventure:{id:adventure.id,schedule:adventure.schedule,roundtrips:adventure.roundtrips}},null,2));
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href)main();
