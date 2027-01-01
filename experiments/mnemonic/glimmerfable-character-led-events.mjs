// Character-led and bidirectional scene events; public synthetic data only.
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
import {PACK} from './glimmerfable-vivid-role-objects.mjs';
import {CAPTIONS} from './glimmerfable-compact-scene-openings.mjs';
import {POLICIES,sumCounts,shares,DOMAIN as FIXTURE_DOMAIN} from './glimmerfable-local-scene-density.mjs';
import {audit as fusedAudit,fusedCounts,VERBS,validateVerbs} from './glimmerfable-fused-scene-events.mjs';

export const DOMAIN='BFL-glimmerfable-character-led-events/1';
export const MODES=Object.freeze(['character-first','bidirectional','bidirectional-mixed']);
const sha=x=>createHash('sha256').update(x).digest('hex');
const unique=xs=>[...new Set(xs)].sort();
const rolesFor=i=>PACK.scenes.find(s=>s.id===CAPTIONS.groups[i].setting).characters.map(c=>PACK.aliases[c]);

// A role can appear in multiple settings; do not add one competing story
// transition per scene. Use one deterministic grammar whose third word
// resolves the scene, and allow only memberships in the versioned pack.
export function characterGraph(subjects){
 validateVerbs();
 assert.equal(subjects.length,8);
 assert.ok(subjects.every(s=>s.length>0&&s.length===subjects[0].length));
 const flat=subjects.flat(),aliases=Object.values(PACK.aliases);
 assert.equal(new Set(flat).size,flat.length);
 assert.ok(!flat.some(w=>aliases.includes(w)));
 const nodes={root:{accept:false,edges:[]},end:{accept:true,edges:[]}};
 for(const [j,alias] of aliases.entries()){
  const allowed=subjects.flatMap((ws,i)=>rolesFor(i).includes(alias)?ws:[]);
  assert.ok(allowed.length>0);
  const verb='v'+j,object='o'+j;
  nodes.root.edges.push({words:[alias],to:verb});
  nodes[verb]={accept:false,edges:[{words:VERBS.verbs,to:object}]};
  nodes[object]={accept:false,edges:[{words:allowed,to:'end'}]};
 }
 const graph={start:'root',nodes},rows=compileCountedGrammar('character-first',graph).rows;
 const perScene=BigInt(subjects[0].length)*BigInt(VERBS.verbs.length)*4n;
 assert.deepEqual(rows.map(r=>[r.words,r.capacity]),[[3,8n*perScene]]);
 return {graph,perScene};
}
export function audit(graph,lex,policy,mode){
 assert.ok(POLICIES.includes(policy)&&MODES.includes(mode));
 const mixed=mode==='bidirectional-mixed',forward=mode!=='character-first';
 const parent=fusedAudit(graph,lex,policy,mixed?'mixed-expanded':'event-expanded');
 const reverse=characterGraph(parent.subjects);
 const global=parent.resource.sentences.find(s=>s.id==='global');
 const forwardSentences=forward?parent.resource.sentences.filter(s=>s.id!=='global'):[];
 const sentences=[...forwardSentences,{id:'character-first',graph:reverse.graph},global];
 const roots=sentences.filter(s=>s.id!=='global').flatMap(s=>s.graph.nodes[s.graph.start].edges.flatMap(e=>e.words));
 assert.equal(new Set(roots).size,roots.length);
 const resource={sentences,stories:[{id:'story',states:[
  {accept:false,edges:sentences.filter(s=>s.id!=='global').map(s=>({grammar:s.id,to:1,maxWords:3}))},
  {accept:true,edges:[{grammar:'global',to:1,maxWords:3}]}
 ]}]};
 const [a,b]=parent.openingRadices;
 assert.equal(b,reverse.perScene);
 const openingRadices=[forward?a:0n,reverse.perScene+(forward?b:0n)];
 const byBranch=fusedCounts(parent.subjects.map(()=>openingRadices),parent.globalRadices),total=sumCounts(byBranch);
 assert.deepEqual(counts(resource,512),total);
 assert.ok(byBranch.every(row=>row.every((n,w)=>n===byBranch[0][w])));
 if(mode==='character-first')assert.deepEqual(total,parent.total);
 else {
  const extra=sumCounts(fusedCounts(parent.subjects.map(()=>[0n,reverse.perScene]),parent.globalRadices));
  assert.deepEqual(total,parent.total.map((n,w)=>n+extra[w]));
 }
 return {...parent,resource,openingRadices,byBranch,total,parentTotal:parent.total};
}
export function inspect(text,built,mode,trace=traceFor(built.resource)){
 const path=trace(text);assert.ok(path&&path.slice(1).every(id=>id==='global'));
 const clauses=text.slice(0,-1).toLowerCase().split('. ').map(s=>s.split(' ')),op=clauses[0];
 assert.equal(clauses.length,path.length);
 let index,alias,form;
 if(path[0]==='character-first'){
  assert.equal(op.length,3);assert.ok(VERBS.verbs.includes(op[1]));
  index=built.subjects.findIndex(xs=>xs.includes(op[2]));alias=op[0];form='character-first';
 }else{
  assert.notEqual(mode,'character-first');index=Number(path[0].slice(8));
  assert.equal(path[0],'opening-'+index);
  alias=op.at(-1);
  if(op.length===2){
   assert.equal(mode,'bidirectional-mixed');assert.ok(CAPTIONS.groups[index].cues.includes(op[0]));form='caption';
  }else{
   assert.equal(op.length,3);assert.ok(built.subjects[index].includes(op[0])&&VERBS.verbs.includes(op[1]));form='scene-first';
  }
 }
 assert.ok(index>=0&&index<8&&rolesFor(index).includes(alias));
 const character=Object.entries(PACK.aliases).find(([,a])=>a===alias)[0];
 assert.ok(clauses.slice(1).every(ws=>ws.some(w=>built.global.has(w))));
 return {setting:CAPTIONS.groups[index].setting,character,form,openingWords:op.length};
}
function qualify(built,policy,mode,bits){
 const schedule=minimumSchedule(w=>built.total[w]??0n,bits),parentSchedule=minimumSchedule(w=>built.parentTotal[w]??0n,bits);
 if(mode==='character-first')assert.deepEqual(schedule,parentSchedule);
 else assert.ok(schedule.every((w,i)=>w<=parentSchedule[i]));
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
  return {size,witnesses:64,characters:unique(ws.map(x=>x.character)),settings:unique(ws.map(x=>x.setting)),forms:Object.fromEntries(['character-first','scene-first','caption'].map(f=>[f,ws.filter(x=>x.form===f).length])),settingCounts:Object.fromEntries(CAPTIONS.groups.map(g=>[g.setting,ws.filter(x=>x.setting===g.setting).length]))};
 });
 const distribution=[32,33].map((size,i)=>({size,words:schedule[i],settings:shares(built.byBranch,schedule[i]).map((r,j)=>({setting:CAPTIONS.groups[j].setting,...r}))}));
 assert.ok(distribution.every(d=>d.settings.every(s=>s.ppm===125000)));
 return {policy,mode,genome,id:c.id,certificate:cert,schedule,parentSchedule,observed,distribution,witnesses,subjectQuota:built.subjects[0].length,openingRadices:built.openingRadices.map(String),globalRadices:built.globalRadices.map(String)};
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
 const report={schema:DOMAIN,bits,baseId:BASE_ID,baseSha256:sha(frozenRaw),lexiconSha256:sha(lexRaw),results,selectedModel:null,finalModelEligible:false,humanMemorabilityMeasured:false,limitations:'Role-first changes grammatical order, not necessarily naturalness or plausibility. Scene tokens are editorial/surface associations; later clauses are globally grounded. Canonical recovery only.'};
 writeFileSync(join(out,'report.json'),JSON.stringify(report,null,2)+'\n',{flag:'wx'});
 console.log(JSON.stringify({bits,results:results.map(({witnesses,certificate,...r})=>r)},null,2));
 assert.ok(results.every(r=>r.status==='canonical-roundtrips-passed'),'Inspect rejected character-led arms');
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href)main();
