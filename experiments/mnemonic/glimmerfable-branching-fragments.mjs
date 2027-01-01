// A single counted, branching language: structure and words share one rank.
import assert from 'node:assert/strict';
import {compileCountedGrammar} from './counted-grammar.mjs';
import {pruneLanguage} from './grammar-language-policy.mjs';
import {counts} from './glimmerfable-bass-ben-stories.mjs';
import {openingMass} from './glimmerfable-transitive-opening-density.mjs';
import {resourceSize} from './glimmerfable-syllable-budget.mjs';
import {sceneMarkers,sceneEventGraph,inspectSceneEvent} from './glimmerfable-scene-fragments.mjs';
import {describedActorEvents} from './glimmerfable-described-actor-events.mjs';
import {describedCommands} from './glimmerfable-described-commands.mjs';
import {debtCounts,inspectDebt,targetGate} from './glimmerfable-branching-debt.mjs';
import {subjectTokenCost,namedComponentMass} from './glimmerfable-named-subjects.mjs';
import {XL_RESOURCE_LIMITS} from './functional-genome.mjs';
export const TARGET_WORDS=21;
export function projectEvent(graph,anchors,scores,syllables,cap,floor,widths=[3],pairCap=cap,namedSubjects=new Map()){
 assert.ok(widths.length&&widths.every(w=>w===2||w===3));
 const nodes={},memo=new Map(),intern=new Map();
 function visit(id,depth,left,hit){
  const key=JSON.stringify([id,depth,left,hit]);
  if(memo.has(key))return memo.get(key);
  const n=graph.nodes[id],accept=widths.includes(depth)&&n.accept&&hit&&(depth!==2||cap-left<=pairCap),groups=new Map();
  if(depth<Math.max(...widths))for(const e of n.edges){
   const partitions=new Map();
   for(const w of e.words){
    const k=subjectTokenCost(w,depth,scores,syllables,floor,namedSubjects);
    if(k===null||k>left)continue;
    const next=JSON.stringify([left-k,hit||anchors.has(w)]);
    if(!partitions.has(next))partitions.set(next,[]);
    partitions.get(next).push(w);
   }
   for(const [key,words] of partitions){
    const [remaining,seen]=JSON.parse(key),to=visit(e.to,depth+1,remaining,seen);
    if(to!==null){if(!groups.has(to))groups.set(to,[]);groups.get(to).push(...words);}
   }
  }
  if(!accept&&!groups.size){memo.set(key,null);return null;}
  const edges=[...groups].map(([to,words])=>({to,words:[...words].sort()})).sort((a,b)=>a.to<b.to?-1:a.to>b.to?1:0);
  const sig=JSON.stringify({accept,edges});let out=intern.get(sig);
  if(out===undefined){out='n'+intern.size;intern.set(sig,out);nodes[out]={accept,edges};}
  memo.set(key,out);return out;
 }
 const start=visit(graph.start,0,cap,false);
 if(start===null)return null;
 const used=new Set();function walk(id){if(used.has(id))return;used.add(id);for(const e of nodes[id].edges)walk(e.to);}walk(start);
 return {start,nodes:Object.fromEntries(Object.entries(nodes).filter(([id])=>used.has(id)))};
}

// Combine disjoint rooted graphs; concatenate independently grounded events
// using screened temporal connectives, with no connector as a fragment root.
export function compoundEvents(graphs,connectors,maxWords=TARGET_WORDS){
 assert.ok(Number.isInteger(maxWords)&&maxWords>=3&&maxWords<=TARGET_WORDS);
 if(!graphs.length)return null;
 const roots=new Set(),base={r:{accept:false,edges:[]}};
 for(const [i,g] of graphs.entries()){
  const name=k=>'g'+i+'-'+k;
  for(const e of g.nodes[g.start].edges){
   for(const w of e.words){assert.ok(!roots.has(w));roots.add(w);}
   base.r.edges.push({words:e.words,to:name(e.to)});
  }
  for(const [id,n] of Object.entries(g.nodes))if(id!==g.start)base[name(id)]={accept:n.accept,edges:n.edges.map(e=>({words:e.words,to:name(e.to)}))};
 }
 assert.ok(connectors.every(w=>!roots.has(w)));
 const copies=connectors.length?1+Math.floor((maxWords-3)/4):1,nodes={};
 for(let i=0;i<copies;i++)for(const [id,n] of Object.entries(base)){
  const edges=n.edges.map(e=>({words:e.words,to:i+'-'+e.to}));
  if(n.accept&&i+1<copies)edges.push({words:connectors,to:(i+1)+'-r'});
  nodes[i+'-'+id]={accept:n.accept,edges};
 }
 if(Object.keys(nodes).length>1024||Object.values(nodes).some(n=>n.edges.length>256))return null;
 return {start:'0-r',nodes};
}
export function branchingCounts(opening,radices,max=512){
 const d=[1n],patterns=[1n];
 for(let w=1;w<=max;w++){
  d.push(radices.reduce((n,[l,m])=>n+m*(d[w-l]??0n),0n));
  patterns.push(radices.reduce((n,[l])=>n+(patterns[w-l]??0n),0n));
 }
 return {total:d.map((_,w)=>opening[0]*(d[w-2]??0n)+opening[1]*(d[w-3]??0n)),patterns:patterns.map((_,w)=>(opening[0]>0n?patterns[w-2]??0n:0n)+(opening[1]>0n?patterns[w-3]??0n:0n))};
}
export function buildBranching(built,allowed,anchors,scores,syllables,cap,floor,{mixed=false,sceneProjection=null,commandProjection=null,adaptive=false,targetAdaptive=false,namedSubjects=new Map(),actorProjection=null}={}){
 assert.ok(!targetAdaptive||adaptive);
 assert.ok(!actorProjection||mixed&&typeof actorProjection==='function');
 assert.ok(!sceneProjection||mixed&&typeof sceneProjection==='function');
 assert.ok(!commandProjection||mixed&&typeof commandProjection==='function');
 const root=built.resource.stories[0].states[0],ids=new Set(root.edges.map(e=>e.grammar));
 const openings=built.resource.sentences.filter(s=>ids.has(s.id));
 // Prevent an optional third opening word from also starting a tail.
 const reserved=new Set();
 for(const s of openings)for(const n of Object.values(s.graph.nodes))if(n.accept)for(const e of n.edges)for(const w of e.words)reserved.add(w);
 const connectors=['then','before','while'].filter(w=>allowed.has(w)&&scores.has(w)&&scores.get(w)>=floor&&syllables.has(w));
 const markers=sceneProjection?sceneMarkers(allowed,scores,syllables,floor,new Set([...reserved,...connectors])):[];
 if(sceneProjection&&!markers.length)return {resource:null,reason:'no-screened-scene-markers'};
 const banned=new Set([...reserved,...connectors,...markers]);
 const filterRoot=(g,keep)=>pruneLanguage({start:g.start,nodes:{...g.nodes,[g.start]:{...g.nodes[g.start],edges:g.nodes[g.start].edges.map(e=>({...e,words:e.words.filter(keep)})).filter(e=>e.words.length)}}});
 const triples=[];
 let namedMass=namedComponentMass(null,namedSubjects);
 for(const s of openings){
  const g=filterRoot(s.graph,w=>!banned.has(w));
  if(!g)continue;
  const eventScores=mixed?new Map([...scores].filter(([w])=>!connectors.includes(w)&&!markers.includes(w))):scores;
  const t=projectEvent(g,anchors,eventScores,syllables,cap+2,floor,mixed&&s.id==='character-first'?[2,3]:[3],cap,s.id==='character-first'?namedSubjects:new Map());
  if(t)triples.push(t);
  if(s.id==='character-first')namedMass=namedComponentMass(t,namedSubjects);
 }
 const components=componentRadices(triples),componentReceipt=components.map(([w,n])=>[w,String(n)]);
 if(mixed&&(!connectors.length||components.length!==2))return {resource:null,reason:!connectors.length?'no-screened-connectives':'missing-mixed-event-components',connectors,componentRadices:componentReceipt};
 const compound=mixed?mixedCompoundEvents(triples,connectors):compoundEvents(triples,connectors),tripleRoots=new Set(compound?compound.nodes[compound.start].edges.flatMap(e=>e.words):[]);
 if(!compound)return {resource:null,reason:'no-representable-event-language',connectors};
 let commandGraph=null,commandReceipt=null;
 const commandRoots=new Set();
 if(commandProjection){
  const blocked=new Set([...banned,...tripleRoots]);
  const {commands,descriptions}=commandProjection();
  const result=describedCommands(commands,descriptions,anchors,syllables,cap+2,blocked);
  const {graph,...receipt}=result;commandReceipt=receipt;
  if(!graph)return {resource:null,...receipt,connectors,markers};
  const rows=compileCountedGrammar('described-command',graph).rows;
  assert.equal(rows.length,1);assert.equal(rows[0].words,3);assert.equal(rows[0].capacity,BigInt(receipt.mass));
  commandGraph=graph;
  for(const e of graph.nodes[graph.start].edges)for(const w of e.words)commandRoots.add(w);
 }
 let actorGraph=null,actorReceipt=null;
 if(actorProjection){
  const blocked=new Set([...banned,...tripleRoots,...commandRoots,...namedSubjects.keys()]);
  const {descriptions,actions}=actorProjection();
  const result=describedActorEvents(descriptions,actions,anchors,syllables,cap+2,blocked);
  const {graph,...receipt}=result;actorReceipt=receipt;
  if(!graph)return {resource:null,...receipt,connectors,markers};
  const rows=compileCountedGrammar('described-actor-event',graph).rows;
  assert.equal(rows.length,1);assert.equal(rows[0].words,3);assert.equal(rows[0].capacity,BigInt(receipt.mass));
  actorGraph=graph;
  for(const e of graph.nodes[graph.start].edges)for(const w of e.words)commandRoots.add(w);
 }
 const pairIds=new Set(adaptive?[...built.membership.global,...built.membership['early-anchor'],...built.membership['defer-anchor']]:built.membership.global);
 const pairs=[];
 for(const s of built.resource.sentences.filter(s=>pairIds.has(s.id))){
  const g=filterRoot(s.graph,w=>!banned.has(w)&&!tripleRoots.has(w)&&!commandRoots.has(w));
  if(g)pairs.push({id:s.id,graph:g});
 }
 if(!pairs.some(s=>built.membership.global.includes(s.id)))return {resource:null,reason:'no-disjoint-grounded-pairs',connectors};
 const tails=[...pairs,{id:'branching-events',graph:compound}];
 if(commandGraph)tails.push({id:'branching-described-commands',graph:commandGraph});
 if(actorGraph)tails.push({id:'branching-described-actor-events',graph:actorGraph});
 let sceneReceipt=null;
 if(sceneProjection){
  const event=mixedCompoundEvents(triples,connectors,TARGET_WORDS-3);
  if(!event)return {resource:null,reason:'scene-event-graph-budget',connectors,markers};
  const projection=sceneProjection(markers,connectors),result=sceneEventGraph(markers,projection,event);
  const {graph,...receipt}=result;sceneReceipt=receipt;
  if(!graph)return {resource:null,...receipt,connectors,markers};
  tails.push({id:'branching-scene-events',graph});
 }
 // The matched target variant re-partitions the already screened pair
 // languages after structural root reservations, not the old raw pairs.
 let targetReceipt=null,targetSets=null;
 if(targetAdaptive){
  const rootRows=new Map(),baselineEarly=new Set();
  const eligible=w=>!banned.has(w)&&!tripleRoots.has(w)&&!commandRoots.has(w);
  const global=built.resource.sentences.filter(s=>built.membership.global.includes(s.id));
  const full=built.resource.sentences.filter(s=>built.membership.unrestricted.includes(s.id));
  for(const s of full)for(const e of s.graph.nodes[s.graph.start].edges){
   const n=BigInt(s.graph.nodes[e.to].edges[0].words.length);
   for(const word of e.words)if(eligible(word)){assert.ok(!rootRows.has(word));rootRows.set(word,{word,full:n,anchor:0n});}
  }
  for(const s of global)for(const e of s.graph.nodes[s.graph.start].edges){
   const n=BigInt(s.graph.nodes[e.to].edges[0].words.length);
   for(const word of e.words)if(eligible(word)){const row=rootRows.get(word);assert.ok(row&&row.anchor===0n);row.anchor=n;}
  }
  for(const s of pairs.filter(s=>built.membership['early-anchor'].includes(s.id)))for(const e of s.graph.nodes[s.graph.start].edges)for(const w of e.words)baselineEarly.add(w);
  const special=tails.filter(s=>s.id.startsWith('branching-')),byLength=new Map();
  for(const s of special)for(const row of compileCountedGrammar(s.id,s.graph).rows)byLength.set(row.words,(byLength.get(row.words)??0n)+row.capacity);
  if(!rootRows.size)return {resource:null,reason:'no-target-gate-roots',connectors,markers};
  const selection=targetGate(openingMass({sentences:openings,stories:[{states:[root]}]}),[...rootRows.values()],[...byLength],baselineEarly);
  targetReceipt=selection.receipt;
  const settle=[],early=[],borrow=[];
  for(const s of global){
   const g=filterRoot(s.graph,eligible);
   if(g)settle.push({id:'target-settle-'+s.id,graph:g});
   const h=filterRoot(s.graph,w=>eligible(w)&&selection.early.has(w));
   if(h)early.push({id:'target-early-'+s.id,graph:h});
  }
  for(const s of full){
   const g=filterRoot(s.graph,w=>eligible(w)&&!selection.early.has(w));
   if(g)borrow.push({id:'target-borrow-'+s.id,graph:g});
  }
  targetSets={early,borrow,settle};
  tails.splice(0,tails.length,...settle,...early,...borrow,...special);
 }
 const radicesFor=ss=>{
  const byLength=new Map();
  for(const s of ss)for(const row of compileCountedGrammar(s.id,s.graph).rows)byLength.set(row.words,(byLength.get(row.words)??0n)+row.capacity);
  return [...byLength].sort((a,b)=>a[0]-b[0]);
 };
 const edge=(s,to)=>({grammar:s.id,to,maxWords:s.id.startsWith('branching-')?TARGET_WORDS:2});
 let states,gate=null,radices=adaptive?null:radicesFor(tails),debtResult=null;
 if(adaptive){
  const special=tails.filter(s=>s.id.startsWith('branching-'));
  const early=targetSets?.early??pairs.filter(s=>built.membership['early-anchor'].includes(s.id));
  const borrow=targetSets?.borrow??pairs.filter(s=>built.membership['defer-anchor'].includes(s.id));
  const settle=[...(targetSets?.settle??pairs.filter(s=>built.membership.global.includes(s.id))),...special];
  const clear=[...early,...special];
  if(!borrow.length&&!targetAdaptive)return {resource:null,reason:'no-deferred-pair-roots',connectors,markers};
  const borrowed=radicesFor(borrow);
  assert.ok(borrowed.length===0||borrowed.length===1&&borrowed[0][0]===2);
  const borrowMass=borrowed[0]?.[1]??0n;
  const clearRows=radicesFor(clear),settleRows=radicesFor(settle);
  states=[root,{accept:true,edges:[...clear.map(s=>edge(s,1)),...borrow.map(s=>edge(s,2))]},...(borrow.length?[{accept:false,edges:settle.map(s=>edge(s,1))}]:[])];
  if(!borrow.length){const used=new Set(clear.map(s=>s.id));tails.splice(0,tails.length,...tails.filter(s=>used.has(s.id)));}
  gate={clear:clear.map(s=>s.id),borrow:borrow.map(s=>s.id),settle:settle.map(s=>s.id),clearRadices:clearRows.map(([w,n])=>[w,String(n)]),borrowMass:String(borrowMass),settleRadices:settleRows.map(([w,n])=>[w,String(n)])};
  debtResult=debtCounts(openingMass({sentences:openings,stories:[{states:[root]}]}),clearRows,borrowMass,settleRows);
  if(targetReceipt){assert.equal(String(debtResult.total[21]),targetReceipt.selected.capacity21);assert.equal(String(debtResult.total[22]),targetReceipt.selected.capacity22);}
 }else states=[root,{accept:true,edges:tails.map(s=>edge(s,1))}];
 const resource={sentences:[...openings,...tails],stories:[{id:'story',states}]};
 const size=resourceSize(resource),receipt={size,connectors,markers,sceneReceipt,commandReceipt,actorReceipt,mixed,adaptive,targetAdaptive,targetReceipt,gate,componentRadices:componentReceipt,namedComponentMass:Object.fromEntries(Object.entries(namedMass).map(([w,ns])=>[w,ns.map(String)])),radices:adaptive?null:radices.map(([w,n])=>[w,String(n)]),maxTransitions:Math.max(...states.map(s=>s.edges.length))};
 if(resource.sentences.length>160||receipt.maxTransitions>16||size.tokenOccurrences>XL_RESOURCE_LIMITS.tokenOccurrences||size.jsonChars>XL_RESOURCE_LIMITS.jsonChars)return {resource:null,reason:'branching-resource-budget',...receipt};
 if(mixed){
  const expected=compoundComponentCounts(components,connectors.length,TARGET_WORDS);
  const actual=new Map(compileCountedGrammar('branching-events',compound).rows.map(r=>[r.words,r.capacity]));
  for(let w=1;w<=TARGET_WORDS;w++)assert.equal(actual.get(w)??0n,expected[w]);
 }
 const {total,patterns}=debtResult??branchingCounts(openingMass(resource),radices);
 assert.deepEqual(counts(resource,512),total);
 return {resource,total,patterns,reason:null,...receipt};
}
// Exact component count by width; inputs are disjoint rooted event paths.
export function componentRadices(graphs){
 const map=new Map();
 for(const [i,g] of graphs.entries())for(const row of compileCountedGrammar('component-'+i,g).rows){
  assert.ok([2,3].includes(row.words));map.set(row.words,(map.get(row.words)??0n)+row.capacity);
 }
 return [...map].sort((a,b)=>a[0]-b[0]);
}
export function compoundComponentCounts(radices,connectors,maxWords=TARGET_WORDS){
 assert.ok(Number.isInteger(connectors)&&connectors>=0);
 const K=BigInt(connectors),d=Array(maxWords+1).fill(0n);
 for(let w=1;w<=maxWords;w++)for(const [length,mass] of radices){
  assert.ok([2,3].includes(length)&&mass>0n);
  d[w]+=mass*((w===length?1n:0n)+K*(d[w-length-1]??0n));
 }
 return d;
}
// Product of the original component DAG and remaining total clause budget.
// A component may stop at either two or three words. Only at a terminal
// can a screened connective introduce another complete event.
export function mixedCompoundEvents(graphs,connectors,maxWords=TARGET_WORDS){
 assert.ok(Number.isInteger(maxWords)&&maxWords>=2&&maxWords<=TARGET_WORDS);
 assert.ok(new Set(connectors).size===connectors.length);
 if(!graphs.length)return null;
 const rootWords=new Set(),base={r:{accept:false,edges:[]}};
 for(const [i,g] of graphs.entries()){
  const name=k=>'g'+i+'-'+k;
  for(const e of g.nodes[g.start].edges){
   for(const w of e.words){assert.ok(!rootWords.has(w));rootWords.add(w);}
   base.r.edges.push({words:e.words,to:name(e.to)});
  }
  for(const [id,n] of Object.entries(g.nodes))if(id!==g.start)base[name(id)]={accept:n.accept,edges:n.edges.map(e=>({words:e.words,to:name(e.to)}))};
 }
 const markers=new Set(connectors);
 assert.ok(connectors.every(w=>!rootWords.has(w)));
 for(const n of Object.values(base))assert.ok(n.edges.every(e=>e.words.every(w=>!markers.has(w))),'Connective overlaps a component token');
 const nodes={},memo=new Map(),intern=new Map(),BUDGET=Symbol('graph-budget');
 function visit(id,left){
  const key=id+':'+left;if(memo.has(key))return memo.get(key);
  const n=base[id],edges=[];
  if(left>0){
   for(const e of n.edges){const to=visit(e.to,left-1);if(to!==null)edges.push({words:e.words,to});}
   if(n.accept&&connectors.length&&left>=3){
    const to=visit('r',left-1);if(to!==null)edges.push({words:connectors,to});
   }
  }
  if(!n.accept&&!edges.length){memo.set(key,null);return null;}
  if(edges.length>256)throw BUDGET;
  const signature=JSON.stringify({accept:n.accept,edges});
  let out=intern.get(signature);
  if(out===undefined){
   if(intern.size>=1024)throw BUDGET;
   out='n'+intern.size;intern.set(signature,out);nodes[out]={accept:n.accept,edges};
  }
  memo.set(key,out);return out;
 }
 try{
  const start=visit('r',maxWords);if(start===null)return null;
  const live=new Set();function walk(id){if(live.has(id))return;live.add(id);for(const e of nodes[id].edges)walk(e.to);}walk(start);
  return {start,nodes:Object.fromEntries(Object.entries(nodes).filter(([id])=>live.has(id)))};
 }catch(e){if(e===BUDGET)return null;throw e;}
}
export function splitEventComponents(words,connectors){
 const markers=new Set(connectors),components=[[]];
 for(const w of words){if(markers.has(w))components.push([]);else components.at(-1).push(w);}
 assert.ok(components.every(ws=>[2,3].includes(ws.length)),'Invalid event components');
 return components;
}
export function inspectBranching(path,clauses,anchors,connectors,{mixed=false,markers=[],gate=null}={}){
 assert.equal(path.length,clauses.length);
 if(gate)inspectDebt(path,clauses.slice(1),anchors,gate);
 for(const [i,ws] of clauses.entries()){
  if(!i)continue;
  if(['branching-described-commands','branching-described-actor-events'].includes(path[i])){assert.ok(ws.length===3||path[i]==='branching-described-actor-events'&&ws.length===2);assert.ok(ws.some(w=>anchors.has(w)));continue;}
  if(!['branching-events','branching-scene-events'].includes(path[i])){assert.equal(ws.length,2);if(!gate)assert.ok(ws.some(w=>anchors.has(w)));continue;}
  assert.ok(ws.length>=2&&ws.length<=TARGET_WORDS);
  const event=path[i]==='branching-scene-events'?inspectSceneEvent(ws,markers,anchors).event:ws;
  if(mixed){
   for(const component of splitEventComponents(event,connectors))assert.ok(component.some(w=>anchors.has(w)));
  }else{
   assert.ok(ws.length>=3&&(ws.length-3)%4===0);
   for(let j=0;j<ws.length;j+=4){
    if(j)assert.ok(connectors.includes(ws[j-1]));
    assert.ok(ws.slice(j,j+3).some(w=>anchors.has(w)));
   }
  }
 }
 return clauses.map(ws=>ws.length).join('-');
}
