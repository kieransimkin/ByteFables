// Exact reachability of inventory-backed opening roles, not generic token hits.
import assert from 'node:assert/strict';
import {compileCountedGrammar} from './counted-grammar.mjs';
export function openingLabels(inventory,scenePack,captions){
 const aliases=new Map(Object.entries(scenePack.aliases).map(([id,word])=>[word,id]));
 const characters=inventory.characters.map(c=>c.id),settings=inventory.settings.map(s=>s.id);
 assert.equal(aliases.size,Object.keys(scenePack.aliases).length);
 assert.ok([...aliases.values()].every(id=>characters.includes(id)));
 const byBranch=new Map(captions.groups.map((g,i)=>['opening-'+i,g.setting]));
 assert.ok([...byBranch.values()].every(id=>settings.includes(id)));
 return {aliases,characters,settings,byBranch,inventoryStatus:inventory.status,inventoryGaps:inventory.openGaps??[]};
}
export function identifyOpening(id,words,labels){
 const setting=labels.byBranch.get(id)??null;
 const alias=id==='character-first'?words[0]:setting?words.at(-1):null;
 return {character:labels.aliases.get(alias)??null,setting};
}
// Count exactly by the designated first or final word. Shared graph
// suffixes are memoized by remaining length; do not enumerate sentences.
export function openingRoleMass(graph,words,position,aliases){
 assert.ok([2,3].includes(words)&&['first','last','none'].includes(position));
 const memo=new Map();
 function suffix(id,left){
  const key=id+':'+left;if(memo.has(key))return memo.get(key);
  const node=graph.nodes[id];let n=0n;
  if(left===0)n=node.accept?1n:0n;
  else for(const e of node.edges)n+=BigInt(e.words.length)*suffix(e.to,left-1);
  memo.set(key,n);return n;
 }
 const result=new Map();
 const add=(id,n)=>{if(n)result.set(id,(result.get(id)??0n)+n);};
 if(position==='first'){
  for(const e of graph.nodes[graph.start].edges){
   const n=suffix(e.to,words-1);
   for(const w of e.words)add(aliases.get(w)??null,n);
  }
 }else if(position==='last'){
  let frontier=new Map([[graph.start,1n]]);
  for(let depth=0;depth<words-1;depth++){
   const next=new Map();
   for(const [id,mass] of frontier)for(const e of graph.nodes[id].edges)next.set(e.to,(next.get(e.to)??0n)+mass*BigInt(e.words.length));
   frontier=next;
  }
  for(const [id,mass] of frontier)for(const e of graph.nodes[id].edges)if(graph.nodes[e.to].accept)for(const w of e.words)add(aliases.get(w)??null,mass);
 }else add(null,suffix(graph.start,words));
 assert.equal([...result.values()].reduce((a,b)=>a+b,0n),suffix(graph.start,words));
 return result;
}
export function universeOpeningReceipt(resource,total,widths,labels){
 const states=resource.stories[0].states,grammars=new Map(resource.sentences.map(s=>[s.id,{graph:s.graph,rows:compileCountedGrammar(s.id,s.graph).rows}]));
 assert.ok(states.length&& !states[0].accept&&states.every(s=>s.edges.every(e=>e.to>0&&e.to<states.length)));
 const wanted=[...new Set(widths)].sort((a,b)=>a-b);
 assert.ok(wanted.length&&wanted.every(w=>Number.isInteger(w)&&w>=1&&w<=64));
 const suffix=states.map(s=>[s.accept?1n:0n]);
 for(let w=1;w<=wanted.at(-1);w++)for(const [i,s] of states.entries()){
  let n=0n;for(const e of s.edges)for(const row of grammars.get(e.grammar).rows)if(row.words<=e.maxWords&&row.words<=w)n+=row.capacity*suffix[e.to][w-row.words];
  suffix[i].push(n);
 }
 const openings=[];
 for(const e of states[0].edges){
  const {graph,rows}=grammars.get(e.grammar),setting=labels.byBranch.get(e.grammar)??null;
  const position=e.grammar==='character-first'?'first':setting?'last':'none';
  for(const row of rows.filter(r=>r.words<=e.maxWords)){
   const roles=openingRoleMass(graph,row.words,position,labels.aliases);
   assert.equal([...roles.values()].reduce((a,b)=>a+b,0n),row.capacity);
   openings.push({to:e.to,words:row.words,setting,roles,mass:row.capacity});
  }
 }
 const reports=wanted.map(words=>{
  const characters=Object.fromEntries(labels.characters.map(id=>[id,0n])),settings=Object.fromEntries(labels.settings.map(id=>[id,0n]));
  let unknownCharacter=0n,unassignedSetting=0n;
  for(const o of openings){
   const tail=suffix[o.to][words-o.words]??0n;
   if(o.setting)settings[o.setting]+=o.mass*tail;else unassignedSetting+=o.mass*tail;
   for(const [id,mass] of o.roles)if(id)characters[id]+=mass*tail;else unknownCharacter+=mass*tail;
  }
  const sum=o=>Object.values(o).reduce((a,b)=>a+b,0n);
  assert.equal(suffix[0][words],total[words]??0n);
  assert.equal(sum(characters)+unknownCharacter,suffix[0][words]);assert.equal(sum(settings)+unassignedSetting,suffix[0][words]);
  return {words,total:suffix[0][words],characters,settings,unknownCharacter,unassignedSetting,missingCharacters:Object.keys(characters).filter(id=>characters[id]===0n),missingSettings:Object.keys(settings).filter(id=>settings[id]===0n)};
 });
 return JSON.parse(JSON.stringify({inventoryStatus:labels.inventoryStatus,inventoryGaps:labels.inventoryGaps,finalModelEligible:false,limitations:'Opening-role reachability in the full grammar, not checksum-constrained image coverage or verified canon. Character-first openings have no assigned setting in this audit.',widths:reports},(_,v)=>typeof v==='bigint'?String(v):v));
}
