// Qualify short openings against frozen qualified broad-tail resources.
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {readFileSync,writeFileSync,mkdirSync} from 'node:fs';
import {join} from 'node:path';
import {compileGenome,LARGE_SCHEMA,XL_SCHEMA,SIZES} from './functional-genome.mjs';
import {makeSeed} from './functional-seeds.mjs';
import {makeFixedSeed} from './functional-founders.mjs';
import {verifyConstruction} from './functional-certificate.mjs';
import {pairGraph} from './glimmerfable-parity-delimited-tails.mjs';
import {validateLexicon,tokenSet} from './glimmerfable-grounded-density.mjs';
import {validateActionAnchors,expandAnchors} from './glimmerfable-action-grounded-tails.mjs';
import {frequencyScores,EVIDENCE_SHA} from './glimmerfable-frequency-floor.mjs';
import {syllableScores} from './glimmerfable-syllable-budget.mjs';
import {BASE_ID,minimumSchedule} from './checksum-width-ablation.mjs';
import {projectedMass} from './glimmerfable-broad-tail-census.mjs';
import {captionRowsFor,planOpenings,requirements} from './glimmerfable-short-opening-census.mjs';
import {compactCaptions} from './glimmerfable-compact-short-captions.mjs';
import {resourceSize} from './glimmerfable-syllable-budget.mjs';
import {LARGE_RESOURCE_LIMITS,XL_RESOURCE_LIMITS} from './functional-genome.mjs';
import {extendShortOpenings} from './glimmerfable-short-opening-materialization.mjs';
import {optimalCounts} from './glimmerfable-optimal-grounding-gates.mjs';
import {wordMachine,proveSegmentation} from './stateful-segmentation-proof.mjs';
import {createStatefulWordLayout} from './stateful-word-layout.mjs';
import {requiredAnchors} from './glimmerfable-adaptive-grounding.mjs';
import {counts,traceFor} from './glimmerfable-bass-ben-stories.mjs';
const sha=x=>createHash('sha256').update(x).digest('hex');
const DOMAIN='BFL-glimmerfable-short-opening-qualification/1';
const IDS={
 'four-of-ten':{'6:250':'9663142c96d101012bd46a365aec12d47880159b65533ac8948d142b72ee611f','5:253':'283de75be1bf61a0098de989c154bced037e3d61d852f96fd034fc96e1b2e3cb'},
 'one-per-two':{'6:250':'14bc52572bd938f97af81ffdef1d0d608df35029039bd90c101d231d757597d0','5:253':'b6d9ef6e1a8e53d68081e431fb9c39b74446608bb13302bcaee8f794008c5b27'}
};
function qualify(resource,total,mode,anchors,scores,syllables,cap,floor,plan,captionRows,schema=LARGE_SCHEMA){
 const schedule=minimumSchedule(w=>total[w]??0n,16);
 const genome=makeFixedSeed({source:{...makeSeed(),schema,resources:resource},checkBytes:2,placement:'prefix',multiplier:17,spread:true,literalCapacity:true});
 const c=compileGenome(genome),cert=verifyConstruction(genome),proof=proveSegmentation(wordMachine(resource));
 assert.equal(cert.status,'construction-verified');assert.equal(cert.checksumBits,16);
 assert.deepEqual(cert.sizes.map(s=>s.maxWords),schedule);assert.equal(proof.status,'unambiguous');
 const layout=createStatefulWordLayout(genome),trace=traceFor(resource),witnesses=[],forms={cue:0,caption:0,original:0};
 const cueSet=new Set(plan.cues),captionSet=new Set(plan.captions.map(p=>p.word));
 let canonical=0,wordsOnly=0;
 for(const size of SIZES){
  const fixtures=['00'.repeat(size),'ff'.repeat(size),...Array.from({length:size<=33?64:1},(_,i)=>Array.from({length:Math.ceil(size/32)},(_,j)=>sha(DOMAIN+':'+size+':'+i+':'+j)).join('').slice(0,size*2))];
  for(const [index,payload] of fixtures.entries()){
   const e=c.run('encode',[payload]).value;assert.equal(e.tag,'some');const path=trace(e.value);assert.ok(path);
   assert.equal(e.value.split(' ').length,schedule[SIZES.indexOf(size)]);assert.deepEqual(c.run('decode',[e.value]).value,{tag:'some',value:payload});canonical++;
   const [opening,...tails]=e.value.slice(0,-1).toLowerCase().split('. ').map(s=>s.split(' '));
   let form='original';
   if(path[0]==='short-cue'){form='cue';assert.equal(opening.length,1);assert.ok(cueSet.has(opening[0])&&anchors.has(opening[0]));}
   else if(path[0].startsWith('short-caption-')){form='caption';assert.equal(opening.length,2);assert.ok(captionSet.has(opening[0])&&captionRows.get(opening[0]).includes(opening[1])&&opening.some(w=>anchors.has(w)));}
   else assert.ok([2,3].includes(opening.length));
   assert.ok(tails.every(ws=>ws.length===2&&ws.every(w=>scores.has(w)&&scores.get(w)>=floor&&syllables.has(w))&&ws.reduce((n,w)=>n+syllables.get(w),0)<=cap));
   assert.ok(tails.filter(ws=>ws.some(w=>anchors.has(w))).length>=requiredAnchors(mode,tails.length));
   if(size<=33){forms[form]++;const r=layout.inspect(e.value.replaceAll('.',''));assert.equal(r.status,'unique-payload');assert.equal(r.parseCount,1);assert.equal(r.payload,payload);wordsOnly++;if(index>=2)witnesses.push({size,index:index-2,text:e.value,textSha256:sha(e.value),form});}
  }
 }
 return {genome,id:c.id,certificate:cert,proof,schedule,witnesses,forms,canonical,wordsOnly};
}
const [frozenPath,lexPath,anchorPath,evidencePath,manifestPath,censusPath,shortPath,parentDir,out,variant='whole-root',tier='large']=process.argv.slice(2);assert.ok(out&&['whole-root','compact-rectangle'].includes(variant)&&['large','xl'].includes(tier));
const schema=tier==='xl'?XL_SCHEMA:LARGE_SCHEMA,limits=tier==='xl'?XL_RESOURCE_LIMITS:LARGE_RESOURCE_LIMITS;
const raw=readFileSync(frozenPath),frozen=JSON.parse(raw),graph=frozen.resources.sentences[0].graph;assert.equal(compileGenome(frozen).id,BASE_ID);
const lex=JSON.parse(readFileSync(lexPath)),pack=JSON.parse(readFileSync(anchorPath));validateLexicon(lex,graph);validateActionAnchors(pack,graph);assert.equal(pack.baseSha256,sha(raw));
const evRaw=readFileSync(evidencePath),ev=JSON.parse(evRaw);assert.equal(sha(evRaw),EVIDENCE_SHA);
const mRaw=readFileSync(manifestPath),m=JSON.parse(mRaw),cRaw=readFileSync(censusPath),census=JSON.parse(cRaw),sRaw=readFileSync(shortPath),short=JSON.parse(sRaw),pRaw=readFileSync(join(parentDir,'report.json')),p=JSON.parse(pRaw);
assert.equal(census.schema,'BFL-glimmerfable-broad-tail-census/1');assert.equal(census.manifestSha256,sha(mRaw));
assert.equal(short.schema,'BFL-glimmerfable-short-opening-census/1');assert.equal(short.manifestSha256,sha(mRaw));assert.equal(short.censusSha256,sha(cRaw));assert.equal(short.openingReportSha256,census.openingReportSha256);
assert.equal(p.schema,'BFL-glimmerfable-direct-tail-qualification/1');assert.equal(p.manifestSha256,sha(mRaw));assert.equal(p.censusSha256,sha(cRaw));assert.equal(p.results.length,4);
const full=pairGraph(graph),anchors=expandAnchors(tokenSet(lex,255),pack,'troponym'),scores=frequencyScores(ev),syllables=syllableScores(ev);
const nouns=new Set(),modifiers=new Set();
for(const a of m.audit){for(const w of Object.keys(a.second))nouns.add(w);for(const w of Object.keys(a.first))modifiers.add(w);}
mkdirSync(out,{recursive:true});const results=[];
for(const [mode,ids] of Object.entries(IDS))for(const [key,parentId] of Object.entries(ids)){
 const [cap,floor]=key.split(':').map(Number);
 const old=p.results.find(r=>r.mode===mode&&r.cap===cap&&r.floor===floor);assert.equal(old.id,parentId);assert.equal(old.status,'qualified');
 const parent=JSON.parse(readFileSync(join(parentDir,parentId+'.genome.json')));assert.equal(compileGenome(parent).id,parentId);
 let plan=short.results.find(r=>r.mode===mode&&r.cap===cap&&r.floor===floor&&r.bits===16);assert.ok(plan);
 const proj=census.rows.at(-1).projections.find(r=>r.cap===cap&&r.floor===floor),row=proj.modes.find(r=>r.mode===mode);
 assert.deepEqual(old.mass,proj.mass);
 const u=projectedMass(full,m.groups,anchors,scores,syllables,cap,floor,{retainLanguages:true});
 assert.equal(String(u.F),proj.mass[1]);assert.equal(String(u.A),proj.mass[0]);
 let captionRows=captionRowsFor(u.languages,modifiers,nouns);
 const cuePool=new Set([...nouns].filter(w=>anchors.has(w)&&scores.has(w)&&scores.get(w)>=floor&&syllables.has(w)&&syllables.get(w)<=3));
 const openingIds=new Set(parent.resources.stories[0].states[0].edges.map(e=>e.grammar)),used=new Set(parent.resources.sentences.filter(s=>openingIds.has(s.id)).flatMap(s=>s.graph.nodes[s.graph.start].edges.flatMap(e=>e.words)));
 const req=requirements(BigInt(row.capacity21),BigInt(row.capacity22),10272n,16),replanned=planOpenings({used,cuePool,captionRows,requirements:req,scores});
 for(const k of Object.keys(replanned))assert.deepEqual(plan[k],replanned[k]);
 if(!plan.feasible){results.push({mode,cap,floor,parentId,status:'capacity-infeasible',requiredCues:plan.requiredCues,requiredCaptions:plan.requiredCaptions,maxCues:plan.maxCues,maxCaptions:plan.maxCaptions});continue;}
 if(variant==='compact-rectangle'){
  const budget=Math.max(0,limits.tokenOccurrences-resourceSize(parent.resources).tokenOccurrences-plan.cues.length);
  const compact=compactCaptions({captionRows,used,cues:plan.cues,required:req.captions,scores,budget});
  if(!compact.feasible){results.push({mode,cap,floor,parentId,status:'representation-refused',captionBudget:budget,...compact});continue;}
  captionRows=compact.rows;
  plan={...plan,captions:compact.captions,captionCapacity:String(compact.capacity),capacity22:String(BigInt(row.capacity22)+compact.capacity*req.tail),rectangleTokens:compact.tokens};
 }
 const {resource,...receipt}=extendShortOpenings(parent.resources,plan,captionRows,cuePool,{limits});
 if(!resource){results.push({mode,cap,floor,parentId,status:'representation-refused',...receipt});continue;}
 const total=counts(resource,512),before=counts(parent.resources,512),continuation=optimalCounts([1n,0n],...old.mass.map(BigInt),mode,513);
 for(let w=0;w<=512;w++){
  const tail=w%2?(continuation[w+1]??0n)/8n:(continuation[w]??0n)/8n;
  assert.equal(total[w],before[w]+BigInt(w%2?plan.cueCapacity:plan.captionCapacity)*tail);
 }
 assert.equal(String(total[21]),plan.capacity21);assert.equal(String(total[22]),plan.capacity22);
 try{
  const {genome,...q}=qualify(resource,total,mode,anchors,scores,syllables,cap,floor,plan,captionRows,schema);
  assert.ok(q.schedule[0]<=21&&q.schedule[1]<=22);
  writeFileSync(join(out,q.id+'.genome.json'),JSON.stringify(genome)+'\n',{flag:'wx'});
  results.push({mode,cap,floor,parentId,status:'qualified',rectangleTokens:plan.rectangleTokens??null,cueCapacity:plan.cueCapacity,captionCapacity:plan.captionCapacity,...receipt,...q});
 }catch(e){results.push({mode,cap,floor,parentId,status:'rejected',...receipt,error:String(e.stack??e).slice(0,2500)});}
}
const report={schema:DOMAIN,variant,tier,genomeSchema:schema,limits,manifestSha256:sha(mRaw),censusSha256:sha(cRaw),shortReportSha256:sha(sRaw),parentReportSha256:sha(pRaw),results,selectedModel:null,finalModelEligible:false,humanMemorabilityMeasured:false};
writeFileSync(join(out,'report.json'),JSON.stringify(report,null,2)+'\n',{flag:'wx'});
console.log(JSON.stringify({...report,results:results.map(({certificate,witnesses,...r})=>r)},null,2));
assert.ok(results.every(r=>r.status!=='rejected'),'Inspect rejected short-opening arms');
