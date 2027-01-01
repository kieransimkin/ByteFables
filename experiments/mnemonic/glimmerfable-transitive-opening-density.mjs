// Expand only existing three-word opening branches. Frozen tails stay exact.
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {readFileSync,writeFileSync,mkdirSync} from 'node:fs';
import {join} from 'node:path';
import {pathToFileURL} from 'node:url';
import {compileCountedGrammar} from './counted-grammar.mjs';
import {compileGenome,LARGE_SCHEMA,LARGE_RESOURCE_LIMITS,SIZES} from './functional-genome.mjs';
import {makeSeed} from './functional-seeds.mjs';
import {makeFixedSeed} from './functional-founders.mjs';
import {verifyConstruction} from './functional-certificate.mjs';
import {counts,traceFor} from './glimmerfable-bass-ben-stories.mjs';
import {minimumSchedule} from './checksum-width-ablation.mjs';
import {resourceSize} from './glimmerfable-syllable-budget.mjs';
import {wordMachine,proveSegmentation} from './stateful-segmentation-proof.mjs';
import {createStatefulWordLayout} from './stateful-word-layout.mjs';
import {EVIDENCE_SHA} from './glimmerfable-frequency-floor.mjs';
const sha=x=>createHash('sha256').update(x).digest('hex');
export const DOMAIN='BFL-glimmerfable-transitive-opening-density/1';
const PARENTS={'four-of-ten':'e6b61dcbca74bd50895c43ab8fe7f42143fbdb611b96c24ab2fc54f12f30ce15','one-per-two':'6ef0ed6b942c295642364258e61d6be459b138c908f6acf5fee756c733f0f365'};
const radices=g=>{const rows=compileCountedGrammar('opening',g).rows;return [2,3].map(w=>rows.find(r=>r.words===w)?.capacity??0n);};
const terminal=n=>n.accept&&n.edges.length===0;
export function extendOpening(graph,verbs){
 const before=radices(graph),out=structuredClone(graph),nodes=out.nodes;
 assert.ok(Array.isArray(verbs)&&new Set(verbs).size===verbs.length&&verbs.every(w=>/^[a-z]+$/.test(w)));
 let added=0n;
 // Visit each shared middle node once, but count its incoming root words.
 const roots=new Map();
 for(const e of nodes[out.start].edges)roots.set(e.to,(roots.get(e.to)??0)+e.words.length);
 for(const [id,multiplicity] of roots){
  const node=nodes[id];assert.equal(node.accept,false);
  const used=new Set(node.edges.flatMap(e=>e.words));
  const branches=node.edges.filter(e=>!terminal(nodes[e.to]));
  if(!branches.length)continue;
  // Overlay can split the original verb edge into several destinations,
  // including a destination which also accepts a two-word opening.
  // Preserve every original edge. New verbs receive the distinct union
  // of existing third tokens, never an accepting second-token state.
  const third=new Set();
  for(const edge of branches){
   const last=nodes[edge.to];
   for(const e of last.edges){
    assert.ok(terminal(nodes[e.to]),'Expected terminal third-token continuation');
    for(const w of e.words)third.add(w);
   }
  }
  const extra=verbs.filter(w=>!used.has(w));
  if(!extra.length)continue;
  assert.ok(third.size);
  const reusable=branches.find(e=>{
   const last=nodes[e.to];
   return !last.accept&&last.edges.reduce((n,e)=>n+e.words.length,0)===third.size;
  });
  if(reusable)reusable.words.push(...extra);
  else {
   let target,i=0;
   do{target='opening-extra-'+i++;}while(Object.hasOwn(nodes,target));
   const end=nodes[branches[0].to].edges[0].to;
   nodes[target]={accept:false,edges:[{words:[...third].sort(),to:end}]};
   node.edges.push({words:extra,to:target});
  }
  added+=BigInt(multiplicity)*BigInt(extra.length)*BigInt(third.size);
 }
 const after=radices(out);
 assert.deepEqual(after,[before[0],before[1]+added]);
 return {graph:out,before,after,added};
}
export function openingMass(resource){
 const root=resource.stories[0].states[0],grammars=new Map(resource.sentences.map(s=>[s.id,s.graph]));
 return root.edges.reduce((n,e)=>{
  assert.equal(e.to,1);assert.equal(e.maxWords,3);
  const a=radices(grammars.get(e.grammar));return [n[0]+a[0],n[1]+a[1]];
 },[0n,0n]);
}
export function extendResource(resource,pools){
 const ids=new Set(resource.stories[0].states[0].edges.map(e=>e.grammar)),receipts=[];
 const next={...resource,sentences:resource.sentences.map(s=>{
  if(!ids.has(s.id))return s;
  assert.ok(s.id==='character-first'||/^opening-[0-7]$/.test(s.id));
  const r=extendOpening(s.graph,s.id==='character-first'?pools.character:pools.scene);
  receipts.push({id:s.id,before:r.before.map(String),after:r.after.map(String),added:String(r.added)});
  return {...s,graph:r.graph};
 })};
 const before=openingMass(resource),after=openingMass(next);
 assert.equal(before[0],after[0]);assert.ok(after[1]>=before[1]);
 const old=counts(resource,512),total=counts(next,512);
 // Every accepted story has exactly one opening, followed solely by pairs.
 for(let w=0;w<=512;w++){
  if(w%2===0)assert.equal(total[w],old[w]);
  else assert.equal(total[w]*before[1],old[w]*after[1]);
 }
 return {resource:next,receipts,before,after,old,total};
}
export function openingRequirement(capacity,opening,target){
 assert.ok(capacity>0n&&opening>0n&&target>0n&&capacity%opening===0n);
 const factor=capacity/opening,required=(target+factor-1n)/factor;
 return {required,additional:required>opening?required-opening:0n};
}
export function qualify(parent,record,pools){
 const original=compileGenome(parent);assert.equal(original.id,record.id);
 const oldCert=verifyConstruction(parent);assert.equal(oldCert.status,'construction-verified');assert.equal(oldCert.checksumBits,16);
 assert.deepEqual(oldCert.sizes.map(s=>s.maxWords),record.schedule);
 const x=extendResource(parent.resources,pools),size=resourceSize(x.resource);
 assert.ok(size.tokenOccurrences<=LARGE_RESOURCE_LIMITS.tokenOccurrences&&size.jsonChars<=LARGE_RESOURCE_LIMITS.jsonChars);
 assert.ok(x.after[1]>x.before[1]);
 const target=1n<<280n,requirement=openingRequirement(x.old[23],x.before[1],target);
 const schedule=minimumSchedule(w=>x.total[w]??0n,16);
 assert.ok(schedule.every((w,i)=>w<=record.schedule[i]));
 const genome=makeFixedSeed({source:{...makeSeed(),schema:LARGE_SCHEMA,resources:x.resource},checkBytes:2,placement:'prefix',multiplier:17,spread:true,literalCapacity:true});
 const c=compileGenome(genome),cert=verifyConstruction(genome),proof=proveSegmentation(wordMachine(x.resource));
 assert.equal(cert.status,'construction-verified');assert.equal(cert.checksumBits,16);
 assert.deepEqual(cert.sizes.map(s=>s.maxWords),schedule);assert.equal(proof.status,'unambiguous');
 const layout=createStatefulWordLayout(genome),trace=traceFor(x.resource),oldTrace=traceFor(parent.resources),witnesses=[];
 for(const size of SIZES){
  const fixtures=['00'.repeat(size),'ff'.repeat(size),...Array.from({length:size<=33?64:1},(_,i)=>Array.from({length:Math.ceil(size/32)},(_,j)=>sha(DOMAIN+':'+size+':'+i+':'+j)).join('').slice(0,size*2))];
  for(const [index,payload] of fixtures.entries()){
   const e=c.run('encode',[payload]).value;assert.equal(e.tag,'some');assert.equal(e.value.split(' ').length,schedule[SIZES.indexOf(size)]);
   assert.deepEqual(c.run('decode',[e.value]).value,{tag:'some',value:payload});
   assert.ok(trace(e.value));
   if(size<=33){
    const result=layout.inspect(e.value.replaceAll('.',''));
    assert.equal(result.status,'unique-payload');assert.equal(result.parseCount,1);assert.equal(result.payload,payload);
    if(index>=2)witnesses.push({size,index:index-2,text:e.value,textSha256:sha(e.value),newOpening:!oldTrace(e.value)});
   }
  }
 }
 return {genome,id:c.id,certificate:cert,proof,oldSchedule:record.schedule,schedule,size,openingBefore:x.before.map(String),openingAfter:x.after.map(String),requiredOpening23:String(requirement.required),additionalOpening23:String(requirement.additional),capacity23Before:String(x.old[23]),capacity23After:String(x.total[23]),target23:String(target),targetReached:schedule[0]<=22&&schedule[1]<=23,receipts:x.receipts,witnesses};
}
function main(){
 const [parentDir,extensionPath,out]=process.argv.slice(2);assert.ok(out);
 const raw=readFileSync(join(parentDir,'report.json')),report=JSON.parse(raw);
 assert.equal(report.schema,'BFL-glimmerfable-concrete-tail-expansion/1');assert.equal(report.bits,16);
 assert.equal(report.expandedPairs,'82333544');assert.equal(report.results.length,2);
 const extRaw=readFileSync(extensionPath),ext=JSON.parse(extRaw);
 assert.equal(ext.schema,'BFL-transitive-opening-extension/1');assert.equal(ext.evidenceSha256,EVIDENCE_SHA);assert.equal(ext.wordnetVersion,'3.0');
 assert.equal(new Set(ext.rows.map(r=>r.word)).size,ext.rows.length);
 for(const r of ext.rows){assert.match(r.word,/^[a-z]+$/);assert.ok(r.zipf>=2.5&&Number.isInteger(r.syllables)&&r.syllables>=1&&r.syllables<=3&&r.frames.length&&r.frames.every(f=>[8,9,10].includes(f)));}
 const pools={character:ext.rows.filter(r=>r.frames.some(f=>f===8||f===9)).map(r=>r.word),scene:ext.rows.filter(r=>r.frames.some(f=>f===9||f===10)).map(r=>r.word)};
 mkdirSync(out,{recursive:true});const results=[];
 for(const record of report.results){
  assert.equal(record.status,'qualified');assert.equal(record.id,PARENTS[record.mode]);assert.deepEqual(record.schedule.slice(0,2),[22,24]);
  try{
   const parent=JSON.parse(readFileSync(join(parentDir,record.id+'.genome.json')));
   const {genome,...row}=qualify(parent,record,pools);
   writeFileSync(join(out,row.id+'.genome.json'),JSON.stringify(genome)+'\n',{flag:'wx'});
   results.push({mode:record.mode,parentId:record.id,status:'qualified',...row});
  }catch(e){results.push({mode:record.mode,parentId:record.id,status:'rejected',reason:String(e.stack??e).slice(0,2000)});}
 }
 const result={schema:DOMAIN,parentRun:53164553803,parentReportSha256:sha(raw),extensionSha256:sha(extRaw),pools:Object.fromEntries(Object.entries(pools).map(([k,v])=>[k,v.length])),results,selectedModel:null,finalModelEligible:false,humanMemorabilityMeasured:false,limitations:'Coarse orientation-level transitive frame screen; no per-pair semantic or noun animacy guarantee. Existing editorial scene and cast unchanged; no canon claim.'};
 writeFileSync(join(out,'report.json'),JSON.stringify(result,null,2)+'\n',{flag:'wx'});
 console.log(JSON.stringify({...result,results:results.map(({certificate,witnesses,...r})=>r)},null,2));
 assert.ok(results.every(r=>r.status==='qualified'),'Inspect rejected opening expansion arms');
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href)main();
