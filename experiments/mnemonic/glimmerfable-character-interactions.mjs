// Initial inventory-wide scene construction. Public fixture research only.
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {readFileSync,writeFileSync,mkdirSync} from 'node:fs';
import {join} from 'node:path';
import {pathToFileURL} from 'node:url';
import {compileGenome} from './functional-genome.mjs';
import {counts,traceFor,evaluateResource} from './glimmerfable-bass-ben-stories.mjs';
import {sceneResources as parentResources,PACK,ROLES} from './glimmerfable-character-actions.mjs';
export {PACK,ROLES};
import {inventory,coverageStatus} from './glimmerfable-universe-coverage.mjs';
const raw=readFileSync(new URL('./bass-ben-universe-scenes-v1.json',import.meta.url));
export const DOMAIN='BFL-glimmerfable-character-interactions/1';
const roleRaw=readFileSync(new URL('./bass-ben-character-actions-v1.json',import.meta.url));
const interactionRaw=readFileSync(new URL('./bass-ben-character-interactions-v1.json',import.meta.url));
export const INTERACTIONS=JSON.parse(interactionRaw);
const hash=x=>createHash('sha256').update(x).digest('hex');
const sorted=x=>[...x].sort();
export function sceneResources(pack=PACK,roles=ROLES,interactions=INTERACTIONS){
 const res=parentResources(pack,roles);
 assert.equal(interactions.schema,'BFL-bass-ben-character-interactions/1');
 assert.equal(interactions.status,'authored-research-draft');
 assert.equal(interactions.scenes.length,pack.scenes.length);
 for(const s of pack.scenes){
  const matches=interactions.scenes.filter(x=>x.id===s.id);
  assert.equal(matches.length,1);
  const f=matches[0];
  for(const [list,n] of [[f.verbs,12],[f.adverbs,8]])assert.ok(list.length===n&&new Set(list).size===n);
  const nodes=res.sentences.find(g=>g.id===s.id+'-action').graph.nodes;
  nodes.interactionEnd={accept:true,edges:[{words:f.adverbs,to:'end'}]};
  for(const [i,id] of s.characters.entries()){
   const v=nodes['verb'+i];
   assert.ok(!f.verbs.some(word=>v.edges.some(e=>e.words.includes(word))));
   const target='interactionTarget'+i;
   v.edges.push({words:f.verbs,to:target});
   nodes[target]={accept:false,edges:[{words:s.characters.filter(x=>x!==id).map(x=>pack.aliases[x]),to:'interactionEnd'}]};
  }
 }
 return res;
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
 const verbs=new Set(INTERACTIONS.scenes.find(x=>x.id===id).verbs);
 const chars=new Set(),pairs=new Set();let interactionClauses=0;
 for(const c of text.slice(0,-1).split('. ').slice(1)){
  const [subject,verb,object]=c.toLowerCase().split(' ');
  const actor=aliases.get(subject);chars.add(actor);
  if(verbs.has(verb)){
   const target=aliases.get(object);assert.ok(target&&target!==actor);
   chars.add(target);pairs.add(actor+'>'+target);interactionClauses++;
  }
 }
 const characterIds=sorted(chars);
 assert.ok(characterIds.every(x=>s.characters.includes(x)));
 return {settingId:id,characterIds,pairs:sorted(pairs),interactionClauses};
}
export function fixture(bytes,index){
 const d='BFL-glimmerfable-universe-scenes/1:'+bytes+':'+index; // matched panel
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
  return {bytes,characterIds,settingIds,pairs:sorted(new Set(group.flatMap(x=>x.pairs.map(p=>x.settingId+':'+p)))),interactionClauses:group.reduce((n,x)=>n+x.interactionClauses,0),storiesWithInteractions:group.filter(x=>x.interactionClauses>0).length,...coverageStatus({characterIds,settingIds})};
 });
 return {rows,byWidth};
}
function main(){
 const [out]=process.argv.slice(2);assert.ok(out&&process.argv.length===3);
 mkdirSync(out);
 let record,genome,coverage=null;
 try{
  ({record,genome}=evaluateResource('character-interactions',sceneResources()));
  if(genome)coverage=witness(genome);
 }catch(e){record={mode:'character-interactions',status:'construction-error',reason:String(e.message).slice(0,240)};genome=null;}
 // Shared evaluator retains its original source digest for backwards compatibility;
 // this report pins the actual new source and inventory separately.
 if(genome)writeFileSync(join(out,record.id+'.genome.json'),JSON.stringify(genome,null,2)+'\n',{flag:'wx'});
 const inventorySha256=hash(readFileSync(new URL('./bass-ben-universe-inventory-v1.json',import.meta.url)));
 writeFileSync(join(out,'report.json'),JSON.stringify({schema:DOMAIN,sourceSha256:hash(raw),roleSha256:hash(roleRaw),interactionSha256:hash(interactionRaw),inventorySha256,record,coverage,selectedModel:null,finalModelEligible:false,humanMemorabilityMeasured:false},null,2)+'\n',{flag:'wx'});
 assert.equal(record.status,'research-qualified');
 assert.deepEqual(record.capacity.map(x=>x.words),schedule());
 // Report finite observed coverage even when incomplete; never promote.
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href)main();
