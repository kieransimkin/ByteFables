// Dense two-word opening ablation; public synthetic fixtures only.
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {readFileSync,writeFileSync,mkdirSync} from 'node:fs';
import {join} from 'node:path';
import {pathToFileURL} from 'node:url';
import {compileCountedGrammar} from './counted-grammar.mjs';
import {compileGenome,LARGE_SCHEMA,SIZES} from './functional-genome.mjs';
import {makeSeed} from './functional-seeds.mjs';
import {makeFixedSeed} from './functional-founders.mjs';
import {verifyConstruction} from './functional-certificate.mjs';
import {counts,traceFor} from './glimmerfable-bass-ben-stories.mjs';
import {minimumSchedule,WIDTHS,BASE_ID} from './checksum-width-ablation.mjs';
import {validateLexicon} from './glimmerfable-grounded-density.mjs';
import {overlayPairs} from './pair-overlay.mjs';
import {shortGraph} from './glimmerfable-periodic-grounding.mjs';
import {CAPTIONS} from './glimmerfable-compact-scene-openings.mjs';
import {PACK} from './glimmerfable-vivid-role-objects.mjs';
import {POLICIES,sumCounts,shares,DOMAIN as FIXTURE_DOMAIN} from './glimmerfable-local-scene-density.mjs';
import {audit as orientationAudit,inspect as orientationInspect} from './glimmerfable-character-led-events.mjs';

export const DOMAIN='BFL-glimmerfable-dense-two-word-openings/1';
export const PERIODS=Object.freeze([1,2,3,4]);
export const MODES=Object.freeze(['events','mixed']);
const at=(xs,i)=>xs[i]??0n;
const sha=x=>createHash('sha256').update(x).digest('hex');
const unique=xs=>[...new Set(xs)].sort();
const roles=i=>PACK.scenes.find(s=>s.id===CAPTIONS.groups[i].setting).characters.map(c=>PACK.aliases[c]);
const radices=g=>{const r=compileCountedGrammar('radix',g).rows;return [2,3].map(w=>r.find(x=>x.words===w)?.capacity??0n);};

// Reuse the parent's disjoint subject pools. Both directions of the
// two-word labels are distinct because aliases are excluded from subjects.
export function expandOpenings(parent,mode){
 assert.ok(MODES.includes(mode));
 const subjects=parent.subjects,S=BigInt(subjects[0].length);
 const source=parent.resource;
 assert.ok(subjects.every(s=>BigInt(s.length)===S));
 const added=[];
 const sentences=source.sentences.map(s=>{
  if(s.id==='global'||mode==='events')return s;
  let groups;
  if(s.id==='character-first'){
   groups=Object.values(PACK.aliases).map((alias,i)=>({id:'role-'+i,first:[alias],second:subjects.flatMap((xs,j)=>roles(j).includes(alias)?xs:[])}));
  }else{
   const i=Number(s.id.slice(8));assert.equal(s.id,'opening-'+i);
   groups=[{id:'scene-'+i,first:subjects[i],second:roles(i)}];
  }
  const graph=overlayPairs(s.graph,groups),before=radices(s.graph),after=radices(graph);
  const expected=s.id==='character-first'?32n*S:4n*S;
  assert.deepEqual(before,[0n,s.id==='character-first'?8n*parent.openingRadices[1]/2n:parent.openingRadices[1]/2n]);
  assert.deepEqual(after,[expected,before[1]]);
  added.push(expected);
  return {...s,graph};
 });
 const pairPerScene=mode==='mixed'?8n*S:0n;
 assert.equal(added.reduce((a,b)=>a+b,0n),8n*pairPerScene);
 return {sentences,openingRadices:[pairPerScene,parent.openingRadices[1]]};
}
// Exactly one required anchor per block of k tail clauses; all
// remaining phases use the unchanged unrestricted short source.
export function phaseCounts(anchored,full,period,max=512){
 assert.ok(PERIODS.includes(period)&&Number.isInteger(max)&&max>=0&&max<=1024);
 assert.ok(anchored.every((n,i)=>n>=0n&&n<=full[i]));
 const rows=Array.from({length:period},()=>[1n]);
 for(let w=1;w<=max;w++)for(let i=0;i<period;i++){
  const [a,b]=i===0?anchored:full,next=rows[(i+1)%period];
  rows[i].push(a*at(next,w-2)+b*at(next,w-3));
 }
 return rows;
}
export function audit(graph,lex,policy,mode,period){
 assert.ok(POLICIES.includes(policy)&&MODES.includes(mode)&&PERIODS.includes(period));
 const parent=orientationAudit(graph,lex,policy,'bidirectional'),{sentences,openingRadices}=expandOpenings(parent,mode);
 const fullGraph=shortGraph(graph),full=radices(fullGraph),anchored=parent.globalRadices;
 const states=[parent.resource.stories[0].states[0]];
 for(let i=0;i<period;i++)states.push({accept:true,edges:[{grammar:i===0?'global':'unrestricted',to:1+(i+1)%period,maxWords:3}]});
 const resource={sentences:period===1?sentences:[...sentences,{id:'unrestricted',graph:fullGraph}],stories:[{id:'story',states}]};
 const tails=phaseCounts(anchored,full,period)[0],[a,b]=openingRadices;
 const byBranch=parent.subjects.map(()=>tails.map((_,w)=>a*at(tails,w-2)+b*at(tails,w-3))),total=sumCounts(byBranch);
 assert.deepEqual(counts(resource,512),total);
 assert.ok(total.every((n,w)=>n>=parent.total[w]));
 if(mode==='events'&&period===1)assert.deepEqual(total,parent.total);
 assert.ok(byBranch.every(r=>r.every((n,w)=>n===byBranch[0][w])));
 return {...parent,resource,mode,period,openingRadices,fullRadices:full,byBranch,total,baselineTotal:parent.total};
}
export function inspect(text,built,trace=traceFor(built.resource)){
 const path=trace(text);assert.ok(path);
 const clauses=text.slice(0,-1).split('. '),op=clauses[0].toLowerCase().split(' ');
 assert.equal(clauses.length,path.length);
 let opening;
 if(op.length===3)opening=orientationInspect(clauses[0]+'.',built,'bidirectional',trace);
 else{
  assert.equal(op.length,2);assert.equal(built.mode,'mixed');
  const reverse=path[0]==='character-first',subject=op[reverse?1:0],alias=op[reverse?0:1];
  const i=built.subjects.findIndex(xs=>xs.includes(subject));assert.ok(i>=0&&roles(i).includes(alias));
  if(!reverse)assert.equal(path[0],'opening-'+i);
  opening={setting:CAPTIONS.groups[i].setting,character:Object.entries(PACK.aliases).find(([,a])=>a===alias)[0],form:reverse?'character-label':'scene-label',openingWords:2};
 }
 let anchored=0,required=0;
 for(const [i,c] of clauses.slice(1).entries()){
  const must=i%built.period===0,hit=c.toLowerCase().split(' ').some(w=>built.global.has(w));
  assert.equal(path[i+1],must?'global':'unrestricted');
  if(must){required++;assert.ok(hit);}
  if(hit)anchored++;
 }
 assert.equal(required,Math.ceil((clauses.length-1)/built.period));
 return {...opening,tailClauses:clauses.length-1,required,anchored};
}
function qualify(built,policy,bits){
 const schedule=minimumSchedule(w=>built.total[w]??0n,bits),baseline=minimumSchedule(w=>built.baselineTotal[w]??0n,bits);
 assert.ok(schedule.every((w,i)=>w<=baseline[i]));
 const genome=makeFixedSeed({source:{...makeSeed(),schema:LARGE_SCHEMA,resources:built.resource},checkBytes:bits/8,placement:'prefix',multiplier:17,spread:true,literalCapacity:true});
 const cert=verifyConstruction(genome);assert.equal(cert.status,'construction-verified',JSON.stringify(cert));assert.equal(cert.checksumBits,bits);assert.deepEqual(cert.sizes.map(x=>x.maxWords),schedule);
 const c=compileGenome(genome),trace=traceFor(built.resource),witnesses=[];
 for(const size of SIZES){
  const fixtures=['00'.repeat(size),'ff'.repeat(size),...Array.from({length:size<=33?64:1},(_,i)=>Array.from({length:Math.ceil(size/32)},(_,j)=>sha(FIXTURE_DOMAIN+':'+size+':'+i+':'+j)).join('').slice(0,size*2))];
  for(const [i,payload] of fixtures.entries()){
   const e=c.run('encode',[payload]).value;assert.equal(e.tag,'some');assert.equal(e.value.split(' ').length,schedule[SIZES.indexOf(size)]);
   assert.deepEqual(c.run('decode',[e.value]).value,{tag:'some',value:payload});
   const row=inspect(e.value,built,trace);
   if(size<=33&&i>=2)witnesses.push({size,index:i-2,text:e.value,textSha256:sha(e.value),...row});
  }
 }
 const observed=[32,33].map(size=>{
  const ws=witnesses.filter(x=>x.size===size);assert.equal(ws.length,64);
  return {size,witnesses:64,characters:unique(ws.map(x=>x.character)),settings:unique(ws.map(x=>x.setting)),openingCounts:{two:ws.filter(x=>x.openingWords===2).length,three:ws.filter(x=>x.openingWords===3).length},tailClauses:ws.reduce((n,x)=>n+x.tailClauses,0),required:ws.reduce((n,x)=>n+x.required,0),anchored:ws.reduce((n,x)=>n+x.anchored,0)};
 });
 const distribution=[32,33].map((size,i)=>({size,words:schedule[i],settings:shares(built.byBranch,schedule[i]).map((r,j)=>({setting:CAPTIONS.groups[j].setting,...r}))}));
 assert.ok(distribution.every(d=>d.settings.every(s=>s.ppm===125000)));
 return {policy,mode:built.mode,period:built.period,genome,id:c.id,certificate:cert,schedule,baseline,observed,distribution,witnesses,openingRadices:built.openingRadices.map(String),fullRadices:built.fullRadices.map(String),anchoredRadices:built.globalRadices.map(String),capacity22:built.total[22].toString(),capacity22FloorBits:built.total[22].toString(2).length-1};
}
function main(){
 const [input,lexPath,out,width]=process.argv.slice(2),bits=Number(width);assert.ok(input&&lexPath&&out&&WIDTHS.includes(bits));
 const frozenRaw=readFileSync(input),frozen=JSON.parse(frozenRaw),lexRaw=readFileSync(lexPath),lex=JSON.parse(lexRaw);
 assert.equal(compileGenome(frozen).id,BASE_ID);
 const graph=frozen.resources.sentences[0].graph;validateLexicon(lex,graph);
 mkdirSync(out,{recursive:true});const results=[];
 for(const policy of POLICIES)for(const mode of MODES)for(const period of PERIODS){
  try{
   const built=audit(graph,lex,policy,mode,period),{genome,...row}=qualify(built,policy,bits);
   writeFileSync(join(out,row.id+'.genome.json'),JSON.stringify(genome)+'\n',{flag:'wx'});
   results.push({...row,status:'canonical-roundtrips-passed'});
  }catch(e){results.push({policy,mode,period,status:'rejected',reason:String(e.message).slice(0,500)});}
 }
 const report={schema:DOMAIN,bits,baseId:BASE_ID,baseSha256:sha(frozenRaw),lexiconSha256:sha(lexRaw),results,selectedModel:null,finalModelEligible:false,humanMemorabilityMeasured:false,limitations:'Two-word labels are fragments, not sentences. One global anchor per block does not establish coherent scene narrative. Canonical recovery only.'};
 writeFileSync(join(out,'report.json'),JSON.stringify(report,null,2)+'\n',{flag:'wx'});
 console.log(JSON.stringify({bits,results:results.map(({witnesses,certificate,...r})=>r)},null,2));
 assert.ok(results.every(r=>r.status==='canonical-roundtrips-passed'),'Inspect rejected dense-opening arms');
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href)main();
