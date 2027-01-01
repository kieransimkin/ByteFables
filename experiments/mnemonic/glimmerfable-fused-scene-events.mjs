// Fused scene/cast event experiment; public synthetic fixtures only.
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
import {anchoredGraph,anchoredCounts,tokenSet,validateLexicon} from './glimmerfable-grounded-density.mjs';
import {SUBJECTS} from './glimmerfable-density-first.mjs';
import {PACK} from './glimmerfable-vivid-role-objects.mjs';
import {repeated,branchCounts,sumCounts,shares,POLICIES,DOMAIN as FIXTURE_DOMAIN} from './glimmerfable-local-scene-density.mjs';
import {CAPTIONS,validateCaptions} from './glimmerfable-compact-scene-openings.mjs';

export const DOMAIN='BFL-glimmerfable-fused-scene-events/1';
export const MODES=Object.freeze(['caption-direct','event-authored','event-expanded','mixed-expanded']);
const raw=readFileSync(new URL('./bass-ben-fused-scene-verbs-v1.json',import.meta.url));
export const VERBS=JSON.parse(raw);
const sha=x=>createHash('sha256').update(x).digest('hex');
const unique=xs=>[...new Set(xs)].sort();
const word=w=>typeof w==='string'&&/^[a-z]+$/.test(w);
export function validateVerbs(pack=VERBS){
 assert.equal(pack.schema,'BFL-bass-ben-fused-scene-verbs/1');
 assert.equal(pack.status,'authored-research-draft');
 assert.equal(pack.verbs.length,128);assert.equal(new Set(pack.verbs).size,128);
 assert.ok(pack.verbs.every(w=>word(w)&&!Object.values(PACK.aliases).includes(w)));
 for(const w of ['welcomed','greeted','surprised','enchanted'])assert.ok(pack.verbs.includes(w));
}
export function quotaBound(pools,cap=104){
 assert.ok(pools.length>0&&pools.length<=8&&Number.isInteger(cap)&&cap>=0&&cap<=104);
 let q=cap;
 // Hall on cloned slots: the tightest subset of original groups suffices.
 for(let mask=1;mask<1<<pools.length;mask++){
  const u=new Set();let n=0;
  for(const [i,p] of pools.entries())if(mask&(1<<i)){n++;for(const w of p)u.add(w);}
  q=Math.min(q,Math.floor(u.size/n));
 }
 return q;
}
export function assignBalanced(pools,cap=104){
 const lists=pools.map(unique),quota=quotaBound(lists,cap),owners=new Map(),assigned=lists.map(()=>new Set());
 function augment(i,seen){
  for(const w of lists[i]){
   if(seen.has(w))continue;seen.add(w);
   const old=owners.get(w);
   if(old===i)continue;
   if(old===undefined||augment(old,seen)){
    if(old!==undefined)assigned[old].delete(w);
    owners.set(w,i);assigned[i].add(w);return true;
   }
  }
  return false;
 }
 for(let j=0;j<quota;j++)for(let i=0;i<lists.length;i++)assert.ok(augment(i,new Set()),'Hall bound not attained');
 assert.ok(assigned.every(s=>s.size===quota));
 return {quota,assigned:assigned.map(s=>unique(s))};
}
export function sceneSubjects(lex,policy,expanded){
 assert.ok(POLICIES.includes(policy));validateCaptions();validateVerbs();
 assert.deepEqual(lex.groups.map(g=>g.setting),SUBJECTS.groups.map(g=>g.setting));
 const base=SUBJECTS.groups.map(g=>[g.cue,...g.subjects].slice(0,24));
 assert.ok(base.every(xs=>xs.length===24&&xs.every(word)));
 const reserved=new Map(),roles=new Set(Object.values(PACK.aliases));
 for(const [i,xs] of base.entries())for(const w of new Set([...xs,...CAPTIONS.groups[i].cues])){
  assert.ok(!roles.has(w)&&(!reserved.has(w)||reserved.get(w)===i),'Overlapping scene root');reserved.set(w,i);
 }
 assert.equal(new Set(base.flat()).size,192);
 const pools=lex.groups.map(g=>unique(g[policy]).filter(w=>word(w)&&!reserved.has(w)&&!roles.has(w)));
 const match=expanded?assignBalanced(pools):{quota:0,assigned:pools.map(()=>[])};
 return {quota:match.quota,poolSizes:pools.map(p=>p.length),subjects:base.map((xs,i)=>[...xs,...match.assigned[i]])};
}
export function opening(index,subjects,mode){
 assert.ok(MODES.includes(mode));validateVerbs();
 const captions=CAPTIONS.groups[index].cues,aliases=PACK.scenes.find(s=>s.id===CAPTIONS.groups[index].setting).characters.map(c=>PACK.aliases[c]);
 assert.equal(aliases.length,4);assert.ok(subjects.length&&new Set(subjects).size===subjects.length);
 const cap=mode==='caption-direct'||mode==='mixed-expanded',event=mode!=='caption-direct';
 const nodes={root:{accept:false,edges:[]},roles:{accept:false,edges:[{words:aliases,to:'end'}]},end:{accept:true,edges:[]}};
 if(event)nodes.verb={accept:false,edges:[{words:VERBS.verbs,to:'roles'}]};
 if(cap&&event){
  const both=captions.filter(w=>subjects.includes(w)),onlyCaption=captions.filter(w=>!subjects.includes(w)),onlyEvent=subjects.filter(w=>!captions.includes(w));
  if(both.length){
   nodes.both={accept:false,edges:[{words:aliases,to:'end'},{words:VERBS.verbs,to:'roles'}]};
   nodes.root.edges.push({words:both,to:'both'});
  }
  if(onlyCaption.length)nodes.root.edges.push({words:onlyCaption,to:'roles'});
  if(onlyEvent.length)nodes.root.edges.push({words:onlyEvent,to:'verb'});
  else delete nodes.verb;
 }else nodes.root.edges.push({words:cap?captions:subjects,to:cap?'roles':'verb'});
 const graph={start:'root',nodes},rows=compileCountedGrammar('opening',graph).rows;
 const radices=[cap?16n:0n,event?BigInt(subjects.length)*128n*4n:0n];
 assert.deepEqual([2,3].map(w=>rows.find(r=>r.words===w)?.capacity??0n),radices);
 return {graph,radices};
}
export function fusedCounts(radices,global,max=512){
 const g=repeated(global,max);
 return radices.map(([a,b])=>g.map((_,w)=>a*(g[w-2]??0n)+b*(g[w-3]??0n)));
}
export function audit(graph,lex,policy,mode){
 assert.ok(MODES.includes(mode)&&POLICIES.includes(policy));
 const expanded=mode.endsWith('expanded'),selected=sceneSubjects(lex,policy,expanded);
 const global=tokenSet(lex,policy==='strict'?0:255),tail=anchoredGraph(graph,global),globalRadices=anchoredCounts(graph,global);
 const openings=selected.subjects.map((s,i)=>opening(i,s,mode));
 const sentences=[...openings.map((o,i)=>({id:'opening-'+i,graph:o.graph})),{id:'global',graph:tail}];
 const roots=sentences.slice(0,8).flatMap(s=>s.graph.nodes[s.graph.start].edges.flatMap(e=>e.words));
 assert.equal(new Set(roots).size,roots.length);
 const resource={sentences,stories:[{id:'story',states:[
  {accept:false,edges:openings.map((_,i)=>({grammar:'opening-'+i,to:1,maxWords:3}))},
  {accept:true,edges:[{grammar:'global',to:1,maxWords:3}]}
 ]}]};
 const byBranch=fusedCounts(openings.map(o=>o.radices),globalRadices),total=sumCounts(byBranch);
 assert.deepEqual(counts(resource,512),total);
 assert.ok(byBranch.every(b=>b.every((n,w)=>n===byBranch[0][w])));
 const local=lex.groups.map(g=>anchoredCounts(graph,new Set(g[policy])));
 const q=[0,1].map(i=>local.reduce((min,x)=>x[i]<min?x[i]:min,local[0][i]));
 const parent=sumCounts(branchCounts(local.map(()=>q),globalRadices,513));
 // Prior balanced caption has the same capacity as prior 3-word opening
 // shifted by one word. No claim that the new schedule dominates it.
 const priorTotal=parent.slice(1);
 return {...selected,resource,global,globalRadices,byBranch,total,priorTotal,openingRadices:openings[0].radices};
}
export function inspect(text,built,mode,trace=traceFor(built.resource)){
 const path=trace(text);assert.ok(path&&path.slice(1).every(x=>x==='global'));
 const i=Number(path[0].slice(8));assert.ok(i>=0&&i<8&&path[0]==='opening-'+i);
 const clauses=text.slice(0,-1).toLowerCase().split('. ').map(s=>s.split(' ')),op=clauses[0];
 assert.equal(path.length,clauses.length);
 if(op.length===2){
  assert.ok(mode==='caption-direct'||mode==='mixed-expanded');assert.ok(CAPTIONS.groups[i].cues.includes(op[0]));
 }else{
  assert.equal(op.length,3);assert.notEqual(mode,'caption-direct');
  assert.ok(built.subjects[i].includes(op[0])&&VERBS.verbs.includes(op[1]));
 }
 const scene=PACK.scenes.find(s=>s.id===CAPTIONS.groups[i].setting);
 const character=scene.characters.find(c=>PACK.aliases[c]===op.at(-1));assert.ok(character);
 assert.ok(clauses.slice(1).every(ws=>ws.some(w=>built.global.has(w))));
 return {setting:scene.id,character,openingWords:op.length,openingSubject:op[0]};
}
function qualify(built,policy,mode,bits){
 const schedule=minimumSchedule(w=>built.total[w]??0n,bits),priorSchedule=minimumSchedule(w=>built.priorTotal[w]??0n,bits);
 const genome=makeFixedSeed({source:{...makeSeed(),schema:LARGE_SCHEMA,resources:built.resource},checkBytes:bits/8,placement:'prefix',multiplier:17,spread:true,literalCapacity:true});
 const cert=verifyConstruction(genome);assert.equal(cert.status,'construction-verified',JSON.stringify(cert));assert.equal(cert.checksumBits,bits);assert.deepEqual(cert.sizes.map(x=>x.maxWords),schedule);
 const c=compileGenome(genome),trace=traceFor(built.resource),witnesses=[];
 for(const size of SIZES){
  const fixtures=['00'.repeat(size),'ff'.repeat(size),...Array.from({length:size<=33?64:1},(_,i)=>Array.from({length:Math.ceil(size/32)},(_,j)=>sha(FIXTURE_DOMAIN+':'+size+':'+i+':'+j)).join('').slice(0,size*2))];
  for(const [i,payload] of fixtures.entries()){
   const e=c.run('encode',[payload]).value;assert.equal(e.tag,'some');assert.equal(e.value.split(' ').length,schedule[SIZES.indexOf(size)]);
   assert.deepEqual(c.run('decode',[e.value]).value,{tag:'some',value:payload});
   const row=inspect(e.value,built,mode,trace);
   if(size<=33&&i>=2)witnesses.push({size,index:i-2,text:e.value,textSha256:sha(e.value),...row});
  }
 }
 const observed=[32,33].map(size=>{
  const ws=witnesses.filter(x=>x.size===size);assert.equal(ws.length,64);
  return {size,witnesses:64,characters:unique(ws.map(x=>x.character)),settings:unique(ws.map(x=>x.setting)),openingSubjects:unique(ws.map(x=>x.openingSubject)).length,
   settingCounts:Object.fromEntries(CAPTIONS.groups.map(g=>[g.setting,ws.filter(x=>x.setting===g.setting).length])),
   openingCounts:{two:ws.filter(x=>x.openingWords===2).length,three:ws.filter(x=>x.openingWords===3).length}};
 });
 const distribution=[32,33].map((size,i)=>({size,words:schedule[i],settings:shares(built.byBranch,schedule[i]).map((r,j)=>({setting:CAPTIONS.groups[j].setting,...r}))}));
 assert.ok(distribution.every(d=>d.settings.every(s=>s.ppm===125000)));
 return {policy,mode,genome,id:c.id,certificate:cert,schedule,priorSchedule,observed,distribution,witnesses,
  additionalSubjectQuota:built.quota,poolSizes:built.poolSizes,subjects:built.subjects,openingRadices:built.openingRadices.map(String),globalRadices:built.globalRadices.map(String)};
}
function main(){
 const [input,lexPath,out,width]=process.argv.slice(2),bits=Number(width);assert.ok(input&&lexPath&&out&&WIDTHS.includes(bits));
 const frozenRaw=readFileSync(input),frozen=JSON.parse(frozenRaw),lexRaw=readFileSync(lexPath),lex=JSON.parse(lexRaw);
 assert.equal(compileGenome(frozen).id,BASE_ID);
 const graph=frozen.resources.sentences[0].graph;validateLexicon(lex,graph);
 mkdirSync(out,{recursive:true});const results=[];
 for(const policy of POLICIES)for(const mode of MODES){
  try{
   const built=audit(graph,lex,policy,mode);
   const {genome,...row}=qualify(built,policy,mode,bits);
   writeFileSync(join(out,row.id+'.genome.json'),JSON.stringify(genome)+'\n',{flag:'wx'});
   results.push({...row,status:'canonical-roundtrips-passed'});
  }catch(e){results.push({policy,mode,status:'rejected',reason:String(e.message).slice(0,500)});}
 }
 const report={schema:DOMAIN,bits,baseId:BASE_ID,baseSha256:sha(frozenRaw),lexiconSha256:sha(lexRaw),verbSha256:sha(raw),results,selectedModel:null,finalModelEligible:false,humanMemorabilityMeasured:false,limitations:'Scene association is not unique semantic meaning. Fused opening drops the separate local clause; subsequent anchors are global. Editorial verb combinations are not human-rated. Canonical recovery only.'};
 writeFileSync(join(out,'report.json'),JSON.stringify(report,null,2)+'\n',{flag:'wx'});
 console.log(JSON.stringify({bits,results:results.map(({witnesses,certificate,subjects,...r})=>r)},null,2));
 assert.ok(results.every(r=>r.status==='canonical-roundtrips-passed'),'Inspect rejected fused opening arms');
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href)main();
