// Compact mnemonic scene captions; public synthetic experiments only.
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
import {SUBJECTS} from './glimmerfable-density-first.mjs';
import {PACK} from './glimmerfable-vivid-role-objects.mjs';
import {makeResources,branchCounts,sumCounts,shares,POLICIES,DOMAIN as FIXTURE_DOMAIN} from './glimmerfable-local-scene-density.mjs';
import {balanceResources} from './glimmerfable-balanced-scene-density.mjs';

export const DOMAIN='BFL-glimmerfable-compact-scene-openings/1';
export const OPENINGS=Object.freeze(['caption','mixed']);
export const BALANCE=Object.freeze(['unbalanced','proportional']);
const raw=readFileSync(new URL('./bass-ben-compact-scene-captions-v1.json',import.meta.url));
export const CAPTIONS=JSON.parse(raw);
const sha=x=>createHash('sha256').update(x).digest('hex');
const unique=xs=>[...new Set(xs)].sort();
export function validateCaptions(pack=CAPTIONS){
 assert.equal(pack.schema,'BFL-bass-ben-compact-scene-captions/1');
 assert.equal(pack.status,'authored-research-draft');
 assert.deepEqual(pack.groups.map(g=>g.setting),SUBJECTS.groups.map(g=>g.setting));
 const all=pack.groups.flatMap(g=>g.cues);
 assert.equal(all.length,32);assert.equal(new Set(all).size,32);
 assert.ok(all.every(w=>/^[a-z]+$/.test(w)&&!Object.values(PACK.aliases).includes(w)));
 for(const [i,g] of pack.groups.entries()){
  assert.equal(g.cues.length,4);assert.ok(g.cues.includes(SUBJECTS.groups[i].cue));
 }
 return true;
}
// Disjoint first-token sets at the story root; overlapping original and
// caption cues are merged inside a single sentence DAG for that scene.
export function compactOpening(index,original,mode,pack=CAPTIONS){
 assert.ok(OPENINGS.includes(mode));validateCaptions(pack);
 const group=pack.groups[index],scene=PACK.scenes.find(s=>s.id===group.setting);
 const aliases=scene.characters.map(c=>PACK.aliases[c]);
 const source=compileCountedGrammar('old',original).rows;
 assert.deepEqual(source.map(r=>[r.words,r.capacity]),[[3,16n]]);
 const nodes={root:{accept:false,edges:[]},caption:{accept:false,edges:[{words:aliases,to:'end'}]},end:{accept:true,edges:[]}};
 if(mode==='caption')nodes.root.edges.push({words:group.cues,to:'caption'});
 else{
  const [edge]=original.nodes[original.start].edges;
  assert.deepEqual(edge.words,[SUBJECTS.groups[index].cue]);
  const first=original.nodes[edge.to],verbEdges=first.edges;
  assert.equal(verbEdges.length,1);
  const verbs=verbEdges[0].words,roles=original.nodes[verbEdges[0].to].edges[0].words;
  assert.deepEqual(roles,aliases);
  assert.ok(!verbs.some(w=>aliases.includes(w)));
  nodes.root.edges.push({words:edge.words,to:'both'},{words:group.cues.filter(w=>!edge.words.includes(w)),to:'caption'});
  nodes.both={accept:false,edges:[{words:aliases,to:'end'},{words:verbs,to:'caption'}]};
 }
 const graph={start:'root',nodes},rows=compileCountedGrammar('new',graph).rows;
 assert.deepEqual(rows.map(r=>[r.words,r.capacity]),mode==='caption'?[[2,16n]]:[[2,16n],[3,16n]]);
 return graph;
}
export function shiftedBranches(parent,mode){
 assert.ok(OPENINGS.includes(mode));
 return parent.map(row=>row.map((n,w)=>(row[w+1]??0n)+(mode==='mixed'?n:0n)));
}
export function audit(graph,lex,policy,balance,mode){
 assert.ok(POLICIES.includes(policy)&&BALANCE.includes(balance)&&OPENINGS.includes(mode));
 const built=balance==='unbalanced'?makeResources(graph,lex,policy,'local-first'):balanceResources(graph,lex,policy,'local-first','proportional');
 const prior=built.resource;
 const sentences=prior.sentences.map(s=>{
  if(!s.id.startsWith('opening-'))return s;
  const i=Number(s.id.slice(8));assert.ok(Number.isInteger(i)&&i>=0&&i<8);
  return {...s,graph:compactOpening(i,s.graph,mode)};
 });
 const states=prior.stories[0].states.map((s,i)=>i===0?{...s,edges:s.edges.map(e=>({...e,maxWords:mode==='caption'?2:3}))}:s);
 const resource={sentences,stories:[{id:'story',states}]};
 const parent=branchCounts(built.branches.map(b=>b.radices),built.globalRadices,513);
 assert.deepEqual(counts(prior,512),sumCounts(parent).slice(0,513));
 const byBranch=shiftedBranches(parent,mode).map(r=>r.slice(0,513)),total=sumCounts(byBranch);
 assert.deepEqual(counts(resource,512),total);
 if(balance==='proportional')assert.ok(byBranch.every(b=>b.every((n,w)=>n===byBranch[0][w])));
 return {...built,resource,prior,byBranch,total,priorTotal:sumCounts(parent)};
}
export function inspect(text,built,mode,trace=traceFor(built.resource)){
 const path=trace(text);assert.ok(path);
 const index=Number(path[0].slice(8)),branch=built.branches[index];
 assert.ok(branch&&path[0]==='opening-'+index);
 const clauses=text.slice(0,-1).toLowerCase().split('. ').map(s=>s.split(' ')),opening=clauses[0];
 assert.equal(path.length,clauses.length);assert.ok(clauses.length>=2);
 assert.ok(CAPTIONS.groups[index].cues.includes(opening[0]));
 assert.ok(opening.length===2||mode==='mixed'&&opening.length===3);
 if(opening.length===3)assert.equal(opening[0],SUBJECTS.groups[index].cue);
 const role=PACK.scenes.find(s=>s.id===branch.setting).characters.find(c=>PACK.aliases[c]===opening.at(-1));
 assert.ok(role);assert.ok(clauses[1].some(w=>branch.local.has(w)));
 assert.ok(clauses.slice(2).every(ws=>ws.some(w=>built.global.has(w))));
 return {setting:branch.setting,character:role,openingWords:opening.length,tailClauses:clauses.length-1,localClauses:clauses.slice(1).filter(ws=>ws.some(w=>branch.local.has(w))).length};
}
function qualify(built,policy,balance,mode,bits){
 const schedule=minimumSchedule(w=>built.total[w]??0n,bits),priorSchedule=minimumSchedule(w=>built.priorTotal[w]??0n,bits);
 if(mode==='caption')assert.deepEqual(schedule,priorSchedule.map(w=>w-1));
 else assert.ok(schedule.every((w,i)=>w<=priorSchedule[i]-1));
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
  return {size,witnesses:64,characters:unique(ws.map(x=>x.character)),settings:unique(ws.map(x=>x.setting)),settingCounts:Object.fromEntries(built.branches.map(b=>[b.setting,ws.filter(x=>x.setting===b.setting).length])),openingCounts:{two:ws.filter(x=>x.openingWords===2).length,three:ws.filter(x=>x.openingWords===3).length}};
 });
 const distribution=[32,33].map((size,i)=>({size,words:schedule[i],settings:shares(built.byBranch,schedule[i]).map((r,j)=>({setting:built.branches[j].setting,...r}))}));
 return {policy,balance,mode,genome,id:c.id,certificate:cert,schedule,priorSchedule,observed,distribution,witnesses,nearBip39:schedule[0]<=30&&schedule[1]<=31};
}
function main(){
 const [input,lexPath,out,width,balance]=process.argv.slice(2),bits=Number(width);assert.ok(input&&lexPath&&out&&WIDTHS.includes(bits)&&BALANCE.includes(balance));
 const frozenRaw=readFileSync(input),frozen=JSON.parse(frozenRaw),lexRaw=readFileSync(lexPath),lex=JSON.parse(lexRaw);
 assert.equal(compileGenome(frozen).id,BASE_ID);
 const graph=frozen.resources.sentences[0].graph;validateLexicon(lex,graph);
 mkdirSync(out,{recursive:true});const results=[];
 for(const policy of POLICIES)for(const mode of OPENINGS){
  try{
   const built=audit(graph,lex,policy,balance,mode);
   const {genome,...row}=qualify(built,policy,balance,mode,bits);
   writeFileSync(join(out,row.id+'.genome.json'),JSON.stringify(genome)+'\n',{flag:'wx'});
   results.push({...row,status:'canonical-roundtrips-passed'});
  }catch(e){results.push({policy,balance,mode,status:'rejected',reason:String(e.message).slice(0,500)});}
 }
 const report={schema:DOMAIN,bits,balance,baseId:BASE_ID,baseSha256:sha(frozenRaw),lexiconSha256:sha(lexRaw),captionSha256:sha(raw),results,selectedModel:null,finalModelEligible:false,humanMemorabilityMeasured:false,limitations:'Two-word captions are fragments and scene cues are editorial aliases. Surface grounding does not imply narrative coherence. Canonical recovery only.'};
 writeFileSync(join(out,'report.json'),JSON.stringify(report,null,2)+'\n',{flag:'wx'});
 console.log(JSON.stringify({bits,balance,results:results.map(({witnesses,certificate,...r})=>r)},null,2));
 assert.ok(results.every(r=>r.status==='canonical-roundtrips-passed'),'Inspect rejected compact opening arms');
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href)main();
