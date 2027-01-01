// Initial inventory-wide scene construction. Public fixture research only.
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {readFileSync,writeFileSync,mkdirSync} from 'node:fs';
import {join} from 'node:path';
import {pathToFileURL} from 'node:url';
import {compileGenome} from './functional-genome.mjs';
import {counts,traceFor,evaluateResource} from './glimmerfable-bass-ben-stories.mjs';
import {inventory,coverageStatus} from './glimmerfable-universe-coverage.mjs';
const raw=readFileSync(new URL('./bass-ben-universe-scenes-v1.json',import.meta.url));
export const PACK=JSON.parse(raw);
export const DOMAIN='BFL-glimmerfable-universe-scenes/1';
const hash=x=>createHash('sha256').update(x).digest('hex');
const sorted=x=>[...x].sort();
export function sceneResources(pack=PACK){
 assert.equal(pack.schema,'BFL-bass-ben-universe-scenes/1');
 assert.equal(pack.status,'authored-research-draft');
 assert.deepEqual(sorted(Object.keys(pack.aliases)),sorted(inventory.characters.map(x=>x.id)));
 assert.deepEqual(sorted(pack.scenes.map(x=>x.id)),sorted(inventory.settings.map(x=>x.id)));
 assert.equal(new Set(Object.values(pack.aliases)).size,inventory.characters.length);
 assert.deepEqual(sorted(new Set(pack.scenes.flatMap(s=>s.characters))),sorted(Object.keys(pack.aliases)));
 assert.equal(new Set(pack.scenes.map(s=>s.opener[0])).size,pack.scenes.length);
 const sentences=[],states=[{accept:false,edges:[]}];
 for(const [i,s] of pack.scenes.entries()){
  assert.equal(s.opener.length,4);
  for(const [list,n] of [[s.characters,4],[s.verbs,4],[s.objects,8],[s.modifiers,8]])assert.ok(list.length===n&&new Set(list).size===n);
  assert.ok(!s.objects.some(x=>s.modifiers.includes(x)));
  const opener=s.id+'-entry',action=s.id+'-action';
  const nodes={};
  for(const [j,w] of s.opener.entries())nodes['n'+j]={accept:false,edges:[{words:[w],to:'n'+(j+1)}]};
  nodes.n4={accept:true,edges:[]};
  sentences.push({id:opener,graph:{start:'n0',nodes}});
  sentences.push({id:action,graph:{start:'root',nodes:{
   root:{accept:false,edges:[{words:s.characters.map(id=>pack.aliases[id]),to:'verb'}]},
   verb:{accept:false,edges:[{words:s.verbs,to:'object'}]},
   object:{accept:false,edges:[{words:s.objects,to:'end'},{words:s.modifiers,to:'modified'}]},
   modified:{accept:false,edges:[{words:s.objects,to:'end'}]},end:{accept:true,edges:[]}
  }}});
  states[0].edges.push({grammar:opener,to:i+1,maxWords:4});
  states.push({accept:true,edges:[{grammar:action,to:i+1,maxWords:4}]});
 }
 return {sentences,stories:[{id:'story',states}]};
}
export function schedule(){
 const dp=counts(sceneResources(),1024);
 let prev=0;
 return [32,33,256,264].map(size=>{
  const target=1n<<BigInt(8*(size+4));
  const w=dp.findIndex((n,i)=>i>prev&&n>=target);
  assert.ok(w>prev);prev=w;return w;
 });
}
export function storyCoverage(text,trace=traceFor(sceneResources())){
 const path=trace(text);assert.ok(path&&path.length>1);
 const id=path[0].slice(0,-6),s=PACK.scenes.find(x=>x.id===id);
 assert.ok(s&&path.slice(1).every(x=>x===id+'-action'));
 const aliases=new Map(Object.entries(PACK.aliases).map(([id,w])=>[w,id]));
 const characterIds=sorted(new Set(text.slice(0,-1).split('. ').slice(1).map(c=>aliases.get(c.split(' ')[0].toLowerCase()))));
 assert.ok(characterIds.every(x=>s.characters.includes(x)));
 return {settingId:id,characterIds};
}
export function fixture(bytes,index){
 const d=DOMAIN+':'+bytes+':'+index;
 return (hash(d)+hash(d+':extra')).slice(0,bytes*2);
}
function witness(genome){
 const c=compileGenome(genome),trace=traceFor(sceneResources()),rows=[];
 for(const bytes of [32,33])for(let index=0;index<64;index++){
  const payload=fixture(bytes,index),encoded=c.run('encode',[payload]).value;
  assert.equal(encoded.tag,'some');
  const text=encoded.value;
  assert.deepEqual(c.run('decode',[text]).value,{tag:'some',value:payload});
  rows.push({bytes,index,text,textSha256:hash(text),...storyCoverage(text,trace)});
 }
 const byWidth=[32,33].map(bytes=>{
  const group=rows.filter(x=>x.bytes===bytes);
  const characterIds=sorted(new Set(group.flatMap(x=>x.characterIds))),settingIds=sorted(new Set(group.map(x=>x.settingId)));
  return {bytes,characterIds,settingIds,...coverageStatus({characterIds,settingIds})};
 });
 return {rows,byWidth};
}
function main(){
 const [out]=process.argv.slice(2);assert.ok(out&&process.argv.length===3);
 mkdirSync(out);
 let record,genome,coverage=null;
 try{
  ({record,genome}=evaluateResource('universe-scenes',sceneResources()));
  if(genome)coverage=witness(genome);
 }catch(e){record={mode:'universe-scenes',status:'construction-error',reason:String(e.message).slice(0,240)};genome=null;}
 // Shared evaluator retains its original source digest for backwards compatibility;
 // this report pins the actual new source and inventory separately.
 if(genome)writeFileSync(join(out,record.id+'.genome.json'),JSON.stringify(genome,null,2)+'\n',{flag:'wx'});
 const inventorySha256=hash(readFileSync(new URL('./bass-ben-universe-inventory-v1.json',import.meta.url)));
 writeFileSync(join(out,'report.json'),JSON.stringify({schema:DOMAIN,sourceSha256:hash(raw),inventorySha256,record,coverage,selectedModel:null,finalModelEligible:false,humanMemorabilityMeasured:false},null,2)+'\n',{flag:'wx'});
 assert.equal(record.status,'research-qualified');
 assert.deepEqual(record.capacity.map(x=>x.words),schedule());
 // Report finite observed coverage even when incomplete; never promote.
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href)main();
