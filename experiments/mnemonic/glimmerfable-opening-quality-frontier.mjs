// Exact quality frontier for additional opening verbs only; keep frozen tails.
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {readFileSync,writeFileSync,mkdirSync} from 'node:fs';
import {join} from 'node:path';
import {pathToFileURL} from 'node:url';
import {compileGenome} from './functional-genome.mjs';
import {counts} from './glimmerfable-bass-ben-stories.mjs';
import {extendOpening,openingMass,openingRequirement,qualify} from './glimmerfable-transitive-opening-density.mjs';
import {EVIDENCE_SHA} from './glimmerfable-frequency-floor.mjs';
const sha=x=>createHash('sha256').update(x).digest('hex');
export const DOMAIN='BFL-glimmerfable-opening-quality-frontier/1';
const MODES={'four-of-ten':['e6b61dcbca74bd50895c43ab8fe7f42143fbdb611b96c24ab2fc54f12f30ce15','4311fd4f6ada4139c06a9dd71d62f2d327ad3b88526ad8600ce812696695fab7'],'one-per-two':['6ef0ed6b942c295642364258e61d6be459b138c908f6acf5fee756c733f0f365','ceb6f340867aa3735eebf3801779818f884ff523ab567bd88f2ebe042eb43bf2']};
export function poolsFor(rows,cap,floor){
 assert.ok([1,2,3].includes(cap)&&Number.isInteger(floor)&&floor>=250&&floor<=901);
 const eligible=rows.filter(r=>r.syllables<=cap&&Math.round(r.zipf*100)>=floor);
 return {character:eligible.filter(r=>r.frames.some(f=>f===8||f===9)).map(r=>r.word),scene:eligible.filter(r=>r.frames.some(f=>f===9||f===10)).map(r=>r.word)};
}
// Only inspect opening graphs during threshold search, not multi-megabyte tails.
export function massAt(resource,pools){
 const ids=new Set(resource.stories[0].states[0].edges.map(e=>e.grammar));
 let mass=0n;
 for(const s of resource.sentences.filter(s=>ids.has(s.id))){
  assert.ok(s.id==='character-first'||/^opening-[0-7]$/.test(s.id));
  mass+=extendOpening(s.graph,s.id==='character-first'?pools.character:pools.scene).after[1];
 }
 return mass;
}
export function selectFrontier(rows,evaluate,required){
 assert.ok(required>0n);
 return [1,2,3].map(cap=>{
  const cache=new Map();
  function at(floor){
   if(!cache.has(floor)){
    const pools=poolsFor(rows,cap,floor),mass=evaluate(pools);
    cache.set(floor,{floor,mass:String(mass),feasible:mass>=required,counts:{character:pools.character.length,scene:pools.scene.length}});
   }
   return cache.get(floor);
  }
  const control=at(250);
  if(!control.feasible)return {cap,control,selected:null,next:null};
  // If the original language suffices, the new-verb filter is vacuous.
  if(at(901).feasible)return {cap,control,selected:at(901),next:null};
  let lo=250,hi=901;
  while(hi-lo>1){const mid=Math.floor((hi+lo)/2);if(at(mid).feasible)lo=mid;else hi=mid;}
  return {cap,control,selected:at(lo),next:at(hi)};
 });
}
export function targets(total,opening){
 return [[21,22],[22,23],[23,24]].flatMap(words=>[16,24,32].map(bits=>({
  words,bits,requirements:words.map((w,i)=>{
   const target=1n<<BigInt((i+32)*8+bits),current=total[w],mass=opening[w%2];
   const req=openingRequirement(current,mass,target);
   return {words:w,capacity:String(current),target:String(target),headroomBits:current.toString(2).length-1-(i+32)*8,requiredOpening:String(req.required),additionalOpening:String(req.additional)};
  })
 })));
}
function main(){
 const [parentDir,expandedDir,out]=process.argv.slice(2);assert.ok(out);
 const pRaw=readFileSync(join(parentDir,'report.json')),p=JSON.parse(pRaw);
 const eRaw=readFileSync(join(expandedDir,'report.json')),e=JSON.parse(eRaw);
 const xRaw=readFileSync(join(expandedDir,'extension.json')),x=JSON.parse(xRaw);
 assert.equal(e.schema,'BFL-glimmerfable-transitive-opening-density/1');assert.equal(e.parentReportSha256,sha(pRaw));assert.equal(e.extensionSha256,sha(xRaw));
 assert.equal(sha(xRaw),'a26c950e70ba3461c60b7db9e6f5d857aa449bd4223b4ecd9e2c8a90bb86868a');
 assert.equal(x.evidenceSha256,EVIDENCE_SHA);assert.equal(x.wordnetVersion,'3.0');assert.equal(x.rows.length,1042);
 assert.equal(p.bits,16);assert.equal(p.results.length,2);assert.equal(e.results.length,2);
 mkdirSync(out,{recursive:true});const results=[];
 for(const [mode,ids] of Object.entries(MODES)){
  const a=p.results.find(r=>r.mode===mode),b=e.results.find(r=>r.mode===mode);
  assert.equal(a.id,ids[0]);assert.equal(b.id,ids[1]);assert.equal(b.parentId,a.id);
  assert.equal(a.status,'qualified');assert.equal(b.status,'qualified');assert.deepEqual(b.schedule.slice(0,2),[22,23]);
  const parent=JSON.parse(readFileSync(join(parentDir,a.id+'.genome.json'))),expanded=JSON.parse(readFileSync(join(expandedDir,b.id+'.genome.json')));
  assert.equal(compileGenome(parent).id,a.id);assert.equal(compileGenome(expanded).id,b.id);
  const old=counts(parent.resources,512),full=counts(expanded.resources,512);
  const before=openingMass(parent.resources),after=openingMass(expanded.resources);
  assert.deepEqual(after.map(String),b.openingAfter);assert.equal(String(full[23]),b.capacity23After);
  const required=openingRequirement(old[23],before[1],1n<<280n).required;
  assert.equal(String(required),b.requiredOpening23);
  assert.equal(massAt(parent.resources,poolsFor(x.rows,3,250)),after[1]);
  const frontier=selectFrontier(x.rows,pools=>massAt(parent.resources,pools),required);
  const arms=[];
  for(const row of frontier.filter(r=>r.selected)){
   const pools=poolsFor(x.rows,row.cap,row.selected.floor);
   const {genome,...q}=qualify(parent,a,pools);
   assert.deepEqual(q.schedule.slice(0,2),[22,23]);assert.equal(q.openingAfter[1],row.selected.mass);
   const path=join(out,q.id+'.genome.json'),bytes=JSON.stringify(genome)+'\n';
   try{writeFileSync(path,bytes,{flag:'wx'});}catch(err){if(err.code!=='EEXIST')throw err;assert.equal(readFileSync(path,'utf8'),bytes);}
   arms.push({cap:row.cap,floor:row.selected.floor,status:'qualified',...q});
  }
  assert.ok(arms.length>0);
  results.push({mode,parentId:a.id,expandedId:b.id,required:String(required),frontier,arms,targets:targets(full,after)});
 }
 const report={schema:DOMAIN,parentRun:53164553803,expandedRun:53166180551,parentReportSha256:sha(pRaw),expandedReportSha256:sha(eRaw),extensionSha256:sha(xRaw),results,selectedModel:null,finalModelEligible:false,humanMemorabilityMeasured:false,limitations:'Frequency and syllable constraints apply only to newly added opening verbs, not all opening words. Frozen tail policy. Hypothetical opening-only targets are not constructed languages. No human recall claim.'};
 writeFileSync(join(out,'report.json'),JSON.stringify(report,null,2)+'\n',{flag:'wx'});
 console.log(JSON.stringify({...report,results:results.map(r=>({...r,arms:r.arms.map(({certificate,witnesses,...a})=>a)}))},null,2));
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href)main();
