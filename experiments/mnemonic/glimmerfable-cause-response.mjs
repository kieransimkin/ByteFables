// Initial inventory-wide scene construction. Public fixture research only.
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {readFileSync,writeFileSync,mkdirSync} from 'node:fs';
import {join} from 'node:path';
import {pathToFileURL} from 'node:url';
import {compileGenome} from './functional-genome.mjs';
import {counts,traceFor,evaluateResource} from './glimmerfable-bass-ben-stories.mjs';
import {sceneResources as parentResources,PACK,ROLES,INTERACTIONS} from './glimmerfable-character-interactions.mjs';
export {PACK,ROLES,INTERACTIONS};
import {inventory,coverageStatus} from './glimmerfable-universe-coverage.mjs';
const raw=readFileSync(new URL('./bass-ben-universe-scenes-v1.json',import.meta.url));
export const DOMAIN='BFL-glimmerfable-cause-response/1';
const roleRaw=readFileSync(new URL('./bass-ben-character-actions-v1.json',import.meta.url));
const interactionRaw=readFileSync(new URL('./bass-ben-character-interactions-v1.json',import.meta.url));
const causeRaw=readFileSync(new URL('./bass-ben-cause-response-v1.json',import.meta.url));
export const CAUSES=JSON.parse(causeRaw);
const hash=x=>createHash('sha256').update(x).digest('hex');
const sorted=x=>[...x].sort();
export function sceneResources(pack=PACK,roles=ROLES,interactions=INTERACTIONS,causes=CAUSES){
 const res=parentResources(pack,roles,interactions);
 assert.equal(causes.schema,'BFL-bass-ben-cause-response/1');
 assert.equal(causes.status,'authored-research-draft');
 assert.equal(causes.groups.length,4);
 const triggers=causes.groups.flatMap(g=>g.triggers);
 assert.equal(triggers.length,8);assert.equal(new Set(triggers).size,8);
 for(const g of causes.groups){
  assert.equal(g.triggers.length,2);assert.equal(g.responses.length,4);
  assert.equal(new Set(g.responses).size,4);
 }
 for(const [si,s] of pack.scenes.entries()){
  const nodes=res.sentences.find(g=>g.id===s.id+'-action').graph.nodes;
  for(const [ai,actor] of s.characters.entries()){
   const v=nodes['verb'+ai];
   assert.ok(!triggers.some(word=>v.edges.some(e=>e.words.includes(word))));
   for(const [gi,g] of causes.groups.entries()){
    const target='causeTarget'+ai+'_'+gi;
    v.edges.push({words:g.triggers,to:target});
    nodes[target]={accept:false,edges:[]};
    for(const [ti,affected] of s.characters.entries()){
     if(affected===actor)continue;
     const token=pack.aliases[affected],link='causeLink'+ai+'_'+gi+'_'+ti,repeat=link+'Repeat',response=link+'Response';
     nodes[target].edges.push({words:[token],to:link});
     nodes[link]={accept:false,edges:[{words:['so'],to:repeat}]};
     nodes[repeat]={accept:false,edges:[{words:[token],to:response}]};
     nodes[response]={accept:false,edges:[{words:g.responses,to:'end'}]};
    }
   }
  }
  res.stories[0].states[si+1].edges[0].maxWords=6;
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
 const causeVerbs=new Set(CAUSES.groups.flatMap(g=>g.triggers));
 const chars=new Set(),pairs=new Set();let interactionClauses=0,causeClauses=0;
 for(const c of text.slice(0,-1).split('. ').slice(1)){
  const [subject,verb,object]=c.toLowerCase().split(' ');
  const actor=aliases.get(subject);chars.add(actor);
  if(verbs.has(verb)||causeVerbs.has(verb)){
   const target=aliases.get(object);assert.ok(target&&target!==actor);
   chars.add(target);pairs.add(actor+'>'+target);interactionClauses++;
   if(causeVerbs.has(verb))causeClauses++;
  }
 }
 const characterIds=sorted(chars);
 assert.ok(characterIds.every(x=>s.characters.includes(x)));
 return {settingId:id,characterIds,pairs:sorted(pairs),interactionClauses,causeClauses};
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
  return {bytes,characterIds,settingIds,pairs:sorted(new Set(group.flatMap(x=>x.pairs.map(p=>x.settingId+':'+p)))),interactionClauses:group.reduce((n,x)=>n+x.interactionClauses,0),storiesWithInteractions:group.filter(x=>x.interactionClauses>0).length,causeClauses:group.reduce((n,x)=>n+x.causeClauses,0),storiesWithCauses:group.filter(x=>x.causeClauses>0).length,...coverageStatus({characterIds,settingIds})};
 });
 return {rows,byWidth};
}
function main(){
 const [out]=process.argv.slice(2);assert.ok(out&&process.argv.length===3);
 mkdirSync(out);
 let record,genome,coverage=null;
 try{
  ({record,genome}=evaluateResource('cause-response',sceneResources()));
  if(genome)coverage=witness(genome);
 }catch(e){record={mode:'cause-response',status:'construction-error',reason:String(e.message).slice(0,240)};genome=null;}
 // Shared evaluator retains its original source digest for backwards compatibility;
 // this report pins the actual new source and inventory separately.
 if(genome)writeFileSync(join(out,record.id+'.genome.json'),JSON.stringify(genome,null,2)+'\n',{flag:'wx'});
 const inventorySha256=hash(readFileSync(new URL('./bass-ben-universe-inventory-v1.json',import.meta.url)));
 writeFileSync(join(out,'report.json'),JSON.stringify({schema:DOMAIN,sourceSha256:hash(raw),roleSha256:hash(roleRaw),interactionSha256:hash(interactionRaw),causeSha256:hash(causeRaw),inventorySha256,record,coverage,selectedModel:null,finalModelEligible:false,humanMemorabilityMeasured:false},null,2)+'\n',{flag:'wx'});
 assert.equal(record.status,'research-qualified');
 assert.deepEqual(record.capacity.map(x=>x.words),schedule());
 // Report finite observed coverage even when incomplete; never promote.
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href)main();
