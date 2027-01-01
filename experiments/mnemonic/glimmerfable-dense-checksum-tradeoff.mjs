// Matched checksum-width qualification on the frozen 22/23-word grammar.
// All entropy fixtures are public deterministic research values.
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {readFileSync,writeFileSync,mkdirSync} from 'node:fs';
import {join} from 'node:path';
import {pathToFileURL} from 'node:url';
import {compileGenome,LARGE_SCHEMA,SIZES} from './functional-genome.mjs';
import {makeSeed} from './functional-seeds.mjs';
import {makeFixedSeed} from './functional-founders.mjs';
import {verifyConstruction} from './functional-certificate.mjs';
import {counts,traceFor} from './glimmerfable-bass-ben-stories.mjs';
import {minimumSchedule} from './checksum-width-ablation.mjs';
import {openingMass} from './glimmerfable-transitive-opening-density.mjs';
import {wordMachine,proveSegmentation} from './stateful-segmentation-proof.mjs';
import {createStatefulWordLayout} from './stateful-word-layout.mjs';
export const DOMAIN='BFL-glimmerfable-dense-checksum-tradeoff/1';
const sha=x=>createHash('sha256').update(x).digest('hex');
const IDS={'four-of-ten':'4311fd4f6ada4139c06a9dd71d62f2d327ad3b88526ad8600ce812696695fab7','one-per-two':'ceb6f340867aa3735eebf3801779818f884ff523ab567bd88f2ebe042eb43bf2'};
const SCALE=1000n;
const ceil=(a,b)=>(a+b-1n)/b;
// A conditional uniform tail-mass multiplier q/1000 scales a story with n
// pair clauses by (q/1000)^n. Integer arithmetic avoids rounded boundaries.
// The opening multiplier is likewise hypothetical, not a grammar edit.
export function minimumTailScale(constraints){
 assert.ok(Array.isArray(constraints)&&constraints.length>0);
 for(const c of constraints)assert.ok(typeof c.capacity==='bigint'&&c.capacity>0n&&typeof c.target==='bigint'&&c.target>0n&&typeof c.openingMultiplier==='bigint'&&c.openingMultiplier>=1n&&Number.isInteger(c.pairs)&&c.pairs>=0&&c.pairs<=512);
 if(constraints.some(c=>c.pairs===0&&c.capacity*c.openingMultiplier<c.target))return null;
 const fits=q=>constraints.every(c=>c.capacity*c.openingMultiplier*q**BigInt(c.pairs)>=c.target*SCALE**BigInt(c.pairs));
 if(fits(SCALE))return SCALE;
 let lo=SCALE,hi=constraints.reduce((n,c)=>{
  if(!c.pairs)return n;
  const bound=ceil(SCALE*c.target,c.capacity*c.openingMultiplier);
  return bound>n?bound:n;
 },SCALE);
 assert.ok(fits(hi));
 while(hi-lo>1n){const mid=(hi+lo)/2n;if(fits(mid))hi=mid;else lo=mid;}
 assert.ok(fits(hi)&&!fits(hi-1n));
 return hi;
}
export function growthGrid(total){
 return [[21,22],[22,23],[23,24]].flatMap(words=>[16,24,32].map(bits=>({
  words,bits,rows:[1,2,4,8,16,32,64,128,256].map(multiplier=>{
   const constraints=words.map((w,i)=>({capacity:total[w],target:1n<<BigInt(8*(32+i)+bits),pairs:(w-(w%2?3:2))/2,openingMultiplier:BigInt(multiplier)}));
   const q=minimumTailScale(constraints);
   return {openingMultiplier:multiplier,tailScalePermille:q===null?null:String(q)};
  })
 })));
}
function qualify(parent,record,bits){
 const original=compileGenome(parent),oldCert=verifyConstruction(parent);
 assert.equal(original.id,record.id);assert.equal(oldCert.status,'construction-verified');assert.equal(oldCert.checksumBits,16);
 assert.deepEqual(oldCert.sizes.map(s=>s.maxWords),record.schedule);
 const resource=parent.resources,raw=JSON.stringify(resource),total=counts(resource,512);
 const schedule=minimumSchedule(w=>total[w]??0n,bits);
 const genome=makeFixedSeed({source:{...makeSeed(),schema:LARGE_SCHEMA,resources:resource},checkBytes:bits/8,placement:'prefix',multiplier:17,spread:true,literalCapacity:true});
 const c=compileGenome(genome),cert=verifyConstruction(genome),proof=proveSegmentation(wordMachine(resource));
 assert.equal(cert.status,'construction-verified');assert.equal(cert.checksumBits,bits);
 assert.deepEqual(cert.sizes.map(s=>s.maxWords),schedule);assert.equal(proof.status,'unambiguous');
 if(bits===16)assert.equal(c.id,record.id);else assert.notEqual(c.id,record.id);
 assert.equal(JSON.stringify(genome.resources),raw);assert.equal(JSON.stringify(parent.resources),raw);
 for(const [i,w] of schedule.entries())assert.equal(c.exactBounds('story',BigInt(w)).capacity,total[w]);
 const layout=createStatefulWordLayout(genome),trace=traceFor(resource),witnesses=[];
 let canonical=0,wordsOnly=0;
 for(const size of SIZES){
  const fixtures=['00'.repeat(size),'ff'.repeat(size),...Array.from({length:size<=33?64:1},(_,i)=>Array.from({length:Math.ceil(size/32)},(_,j)=>sha(DOMAIN+':'+size+':'+i+':'+j)).join('').slice(0,size*2))];
  for(const [index,payload] of fixtures.entries()){
   const e=c.run('encode',[payload]).value;assert.equal(e.tag,'some');assert.ok(trace(e.value));assert.equal(e.value.split(' ').length,schedule[SIZES.indexOf(size)]);
   assert.deepEqual(c.run('decode',[e.value]).value,{tag:'some',value:payload});canonical++;
   if(size<=33){
    const result=layout.inspect(e.value.replaceAll('.',''));
    assert.equal(result.status,'unique-payload');assert.equal(result.parseCount,1);assert.equal(result.payload,payload);wordsOnly++;
    if(index>=2)witnesses.push({size,index:index-2,text:e.value,textSha256:sha(e.value)});
   }
  }
 }
 return {genome,id:c.id,certificate:cert,proof,schedule,resourceSha256:sha(raw),opening:openingMass(resource).map(String),canonical,wordsOnly,witnesses,targets:growthGrid(total)};
}
function main(){
 const [input,out,width]=process.argv.slice(2),bits=Number(width);assert.ok(out&&[16,24,32].includes(bits));
 const raw=readFileSync(join(input,'report.json')),report=JSON.parse(raw);
 assert.equal(report.schema,'BFL-glimmerfable-transitive-opening-density/1');assert.equal(report.results.length,2);
 mkdirSync(out,{recursive:true});const results=[];
 for(const [mode,id] of Object.entries(IDS)){
  const r=report.results.find(x=>x.mode===mode);assert.equal(r.id,id);assert.equal(r.status,'qualified');assert.deepEqual(r.schedule.slice(0,2),[22,23]);
  try{
   const parent=JSON.parse(readFileSync(join(input,id+'.genome.json'))),{genome,...q}=qualify(parent,r,bits);
   writeFileSync(join(out,q.id+'.genome.json'),JSON.stringify(genome)+'\n',{flag:'wx'});results.push({mode,parentId:id,status:'qualified',...q});
  }catch(e){results.push({mode,parentId:id,status:'rejected',reason:String(e.stack??e).slice(0,2000)});}
 }
 const result={schema:DOMAIN,bits,parentRun:53166180551,parentReportSha256:sha(raw),results,selectedModel:null,finalModelEligible:false,humanMemorabilityMeasured:false,limitations:'Same exact grammar; distinct checksum variants. Conditional uniform tail and opening capacity scaling is not a constructed language or a claim of representability, semantic quality, or security.'};
 writeFileSync(join(out,'report.json'),JSON.stringify(result,null,2)+'\n',{flag:'wx'});
 console.log(JSON.stringify({...result,results:results.map(({certificate,witnesses,...r})=>r)},null,2));
 assert.ok(results.every(r=>r.status==='qualified'),'Inspect rejected checksum arms');
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href)main();
