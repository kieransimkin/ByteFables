// Density-first GlimmerFable experiments; public synthetic fixtures only.
import assert from 'node:assert/strict';
import {readFileSync,writeFileSync,mkdirSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {join} from 'node:path';
import {pathToFileURL} from 'node:url';
import {compileCountedGrammar} from './counted-grammar.mjs';
import {compileGenome,SIZES,LARGE_SCHEMA} from './functional-genome.mjs';
import {makeSeed} from './functional-seeds.mjs';
import {makeFixedSeed} from './functional-founders.mjs';
import {verifyConstruction} from './functional-certificate.mjs';
import {counts,traceFor} from './glimmerfable-bass-ben-stories.mjs';
import {minimumSchedule,WIDTHS,BASE_ID} from './checksum-width-ablation.mjs';
import {PACK,SIGNATURES,SHORT_ROLES,VIVID_ROLES} from './glimmerfable-vivid-role-objects.mjs';
const raw=readFileSync(new URL('./bass-ben-density-subjects-v1.json',import.meta.url));
export const SUBJECTS=JSON.parse(raw);
export const ARMS=Object.freeze(['roles','world','structures','hybrid']);
export const DOMAIN='BFL-glimmerfable-density-first/1';
const sha=x=>createHash('sha256').update(x).digest('hex');
const fixture=(size,i)=>Array.from({length:Math.ceil(size/32)},(_,j)=>sha(DOMAIN+':'+size+':'+i+':'+j)).join('').slice(0,size*2);
const wordList=xs=>Array.isArray(xs)&&xs.length&&new Set(xs).size===xs.length&&xs.every(x=>typeof x==='string'&&/^[a-z]+$/.test(x));
const sorted=xs=>[...xs].sort();
export function validateSubjects(pack=SUBJECTS){
 assert.equal(pack.schema,'BFL-bass-ben-density-subjects/1');assert.equal(pack.status,'authored-research-draft');
 assert.deepEqual(sorted(pack.groups.map(g=>g.setting)),sorted(PACK.scenes.map(s=>s.id)));
 const nouns=pack.groups.flatMap(g=>[g.cue,...g.subjects]);
 const verbs=pack.imperatives.flatMap(g=>g.verbs);
 assert.ok(wordList(nouns)&&wordList(verbs)&&wordList(pack.modifiers));
 assert.ok(pack.groups.every(g=>wordList(g.subjects)&&wordList(g.verbs)&&wordList(g.adverbs)));
 assert.ok(pack.imperatives.every(g=>wordList(g.verbs)&&wordList(g.objects)));
 assert.ok(wordList([...Object.values(PACK.aliases),...nouns,...verbs,...pack.modifiers]),'Overlapping first token');
 return true;
}
export function thematicGraph(arm,pack=SUBJECTS){
 assert.ok(ARMS.includes(arm));validateSubjects(pack);
 const nodes={root:{accept:false,edges:[]},end:{accept:true,edges:[]}};
 const add=(id,accept,edges)=>{assert.ok(!Object.hasOwn(nodes,id));nodes[id]={accept,edges};};
 const edge=(words,to)=>({words:[...words],to});
 for(const [i,role] of SIGNATURES.roles.entries()){
  const short=SHORT_ROLES.roles.find(x=>x.character===role.character),vivid=VIVID_ROLES.roles.find(x=>x.character===role.character);
  const verbs=[...role.verbs,...short.verbs];assert.ok(wordList(verbs));
  const action='role'+i,manner=action+'m';
  nodes.root.edges.push(edge([PACK.aliases[role.character]],action));
  add(manner,true,[edge(role.adverbs,'end')]);
  const edges=[edge(verbs,manner)];
  for(const [j,g] of vivid.frames.entries()){
   const target=action+'o'+j;add(target,false,[edge(g.objects,'end')]);edges.push(edge(g.verbs,target));
  }
  add(action,false,edges);
 }
 if(arm!=='roles'){
  for(const [i,g] of pack.groups.entries()){
   const action='world'+i,manner=action+'m';
   nodes.root.edges.push(edge([g.cue,...g.subjects],action));
   add(manner,true,[edge(g.adverbs,'end')]);add(action,false,[edge(g.verbs,manner)]);
  }
 }
 if(arm==='structures'||arm==='hybrid'){
  const modifiers=[];
  for(const [i,g] of pack.groups.entries()){
   const target='modified'+i;
   add(target,true,[edge(g.verbs,'end')]);modifiers.push(edge([g.cue,...g.subjects],target));
  }
  add('modifier',false,modifiers);nodes.root.edges.push(edge(pack.modifiers,'modifier'));
  for(const [i,g] of pack.imperatives.entries()){
   const target='command'+i;add(target,false,[edge(g.objects,'end')]);nodes.root.edges.push(edge(g.verbs,target));
  }
 }
 const graph={start:'root',nodes};compileCountedGrammar('thematic',graph);return graph;
}
export function resources(arm,frozen=null,pack=SUBJECTS){
 const graph=thematicGraph(arm,pack);
 const opening={id:'thematic',graph},e={grammar:'thematic',to:0,maxWords:3};
 if(arm!=='hybrid')return {sentences:[opening],stories:[{id:'story',states:[{accept:true,edges:[e]}]}]};
 assert.ok(frozen);assert.equal(compileGenome(frozen).id,BASE_ID);
 assert.equal(frozen.resources.sentences.length,1);
 const generic={id:'generic',graph:structuredClone(frozen.resources.sentences[0].graph)};
 return {sentences:[opening,generic],stories:[{id:'story',states:[{accept:false,edges:[{...e,to:1}]},{accept:true,edges:[{grammar:'generic',to:1,maxWords:3}]}]}]};
}
// Independent coefficient recurrence: only 2/3-word clauses are admitted.
// The hybrid must begin with a thematic clause; no redundant fixed prefix.
export function recurrence(a,b,{opening=null,max=512}={}){
 assert.ok(typeof a==='bigint'&&typeof b==='bigint'&&a>0n&&b>0n&&Number.isInteger(max)&&max>=0&&max<=1024);
 const body=[1n];for(let w=1;w<=max;w++)body.push(a*(body[w-2]??0n)+b*(body[w-3]??0n));
 return opening?body.map((_,w)=>opening[0]*(body[w-2]??0n)+opening[1]*(body[w-3]??0n)):body;
}
export function analyticRows(arm,pack=SUBJECTS){
 assert.ok(ARMS.includes(arm));validateSubjects(pack);
 let a=0n,b=0n;
 for(const f of SIGNATURES.roles){
  const n=f.verbs.length+SHORT_ROLES.roles.find(x=>x.character===f.character).verbs.length;
  a+=BigInt(n);b+=BigInt(n*f.adverbs.length+VIVID_ROLES.roles.find(x=>x.character===f.character).frames.reduce((s,g)=>s+g.verbs.length*g.objects.length,0));
 }
 if(arm!=='roles')for(const g of pack.groups){const n=1+g.subjects.length;a+=BigInt(n*g.verbs.length);b+=BigInt(n*g.verbs.length*g.adverbs.length);}
 if(arm==='structures'||arm==='hybrid'){
  for(const g of pack.groups){const n=(1+g.subjects.length)*pack.modifiers.length;a+=BigInt(n);b+=BigInt(n*g.verbs.length);}
  for(const g of pack.imperatives)a+=BigInt(g.verbs.length*g.objects.length);
 }
 return [a,b];
}
export function capacityAudit(arm,frozen=null,bits=32){
 assert.ok(WIDTHS.includes(bits));const resource=resources(arm,frozen),opening=analyticRows(arm);
 const compiled=compileCountedGrammar('thematic',resource.sentences[0].graph).rows;
 assert.deepEqual(compiled.map(x=>[x.words,x.capacity]),[[2,opening[0]],[3,opening[1]]]);
 const generic=arm==='hybrid'?compileCountedGrammar('generic',resource.sentences[1].graph).rows:null;
 const tail=generic?[2,3].map(w=>generic.find(r=>r.words===w).capacity):opening;
 const dp=recurrence(...tail,{opening:generic?opening:null,max:512});
 const actual=counts(resource,512);assert.deepEqual(actual,dp);
 const schedule=minimumSchedule(w=>dp[w]??0n,bits);
 return {resource,schedule,opening,tail,at30:dp[30],at31:dp[31],bits};
}
function evaluate(arm,frozen,bits){
 const {resource,schedule,opening,tail,at30,at31}=capacityAudit(arm,frozen,bits);
 const genome=makeFixedSeed({source:{...makeSeed(),schema:LARGE_SCHEMA,resources:resource},checkBytes:bits/8,placement:'prefix',multiplier:17,spread:true,literalCapacity:true});
 const cert=verifyConstruction(genome);assert.equal(cert.status,'construction-verified',JSON.stringify(cert));assert.equal(cert.checksumBits,bits);assert.deepEqual(cert.sizes.map(x=>x.maxWords),schedule);
 const c=compileGenome(genome),trace=traceFor(resource);
 const witnesses=[],aliases=new Map(Object.entries(PACK.aliases).map(([k,v])=>[v,k])),scene=new Map(SUBJECTS.groups.map(g=>[g.cue,g.setting]));
 for(const size of SIZES){
  const payloads=['00'.repeat(size),'ff'.repeat(size),...Array.from({length:size<=33?64:1},(_,i)=>fixture(size,i))];
  for(const [i,payload] of payloads.entries()){
   const e=c.run('encode',[payload]).value;assert.equal(e.tag,'some');assert.equal(e.value.split(' ').length,schedule[SIZES.indexOf(size)]);
   assert.deepEqual(c.run('decode',[e.value]).value,{tag:'some',value:payload});const path=trace(e.value);assert.ok(path);
   if(arm==='hybrid')assert.equal(path[0],'thematic');
   if(i>=2&&size<=33){
    const clauses=e.value.slice(0,-1).toLowerCase().split('. ').map(t=>t.split(' ')),thematic=clauses.filter((_,j)=>path[j]==='thematic');
    const tokens=thematic.flat(),chars=sorted(new Set(tokens.filter(w=>aliases.has(w)).map(w=>aliases.get(w)))),settings=sorted(new Set(tokens.filter(w=>scene.has(w)).map(w=>scene.get(w))));
    witnesses.push({size,index:i-2,words:schedule[SIZES.indexOf(size)],text:e.value,textSha256:sha(e.value),thematicClauses:thematic.length,clauses:clauses.length,characterIds:chars,settingIds:settings});
   }
  }
 }
 const observed=[32,33].map(size=>{
  const group=witnesses.filter(x=>x.size===size);assert.equal(group.length,64);
  return {size,witnesses:64,characterIds:sorted(new Set(group.flatMap(x=>x.characterIds))),settingIds:sorted(new Set(group.flatMap(x=>x.settingIds))),thematicClauses:group.reduce((s,x)=>s+x.thematicClauses,0),clauses:group.reduce((s,x)=>s+x.clauses,0)};
 });
 return {arm,status:'canonical-roundtrips-passed',id:c.id,genome,certificate:cert,schedule,opening:opening.map(String),tail:tail.map(String),capacityAt30:at30.toString(),capacityAt31:at31.toString(),nearBip39:schedule[0]<=30&&schedule[1]<=31,observed,witnesses,finalModelEligible:false};
}
function main(){
 const [input,out,width]=process.argv.slice(2),bits=Number(width);assert.ok(input&&out&&WIDTHS.includes(bits));
 const frozenRaw=readFileSync(input),frozen=JSON.parse(frozenRaw);assert.equal(compileGenome(frozen).id,BASE_ID);
 mkdirSync(out,{recursive:true});const arms=[];
 for(const arm of ARMS){
  try{
   const {genome,...record}=evaluate(arm,frozen,bits);arms.push(record);
   writeFileSync(join(out,record.id+'.genome.json'),JSON.stringify(genome)+'\n',{flag:'wx'});
  }catch(e){arms.push({arm,status:'rejected',reason:String(e.message).slice(0,500),finalModelEligible:false});}
 }
 const report={schema:DOMAIN,checksumBits:bits,baseId:BASE_ID,baseSha256:sha(frozenRaw),subjectSha256:sha(raw),arms,selectedModel:null,productionApproved:false,humanMemorabilityMeasured:false,limitations:'Canonical recovery only. Fully thematic clauses do not guarantee connected narrative. Hybrid tail remains generic. Setting cue counts are surface observations, not verified scene coherence.'};
 writeFileSync(join(out,'report.json'),JSON.stringify(report,null,2)+'\n',{flag:'wx'});
 console.log(JSON.stringify({bits,arms:arms.map(({witnesses,certificate,...x})=>x)},null,2));
 assert.ok(arms.every(x=>x.status==='canonical-roundtrips-passed'),'Inspect rejected arms');
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href)main();
