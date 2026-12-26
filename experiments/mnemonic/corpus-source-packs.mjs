// External corpus-derived research packs. The exact ordered graph is embedded
// in every BFL genome; no corpus, filesystem or NLP model enters the decoder.
import { compileCountedGrammar } from './counted-grammar.mjs';
import { makeSeed } from './functional-seeds.mjs';
import { overlayPairs } from './pair-overlay.mjs';
import { EXPANDED_SCHEMA } from './functional-genome.mjs';
const id=/^[a-z][a-z0-9-]{0,63}$/;
const checked=new WeakMap();
function words(xs){
 if(!Array.isArray(xs)||!xs.length||xs.length>6000||xs.some(w=>typeof w!=='string'||!/^[a-z]{1,64}$/.test(w))||new Set(xs).size!==xs.length)throw Error('Invalid source pack word list');
 return [...xs];
}
function flatGraph(p){
 const nodes={root:{accept:false,edges:[]},actor:{accept:false,edges:[]},end:{accept:true,edges:[]}};
 const edge=(a,ws,to)=>nodes[a].edges.push({words:[...ws],to});
 edge('root',words(p.modifiers),'actor');
 for(const g of p.groups){
  const actors=words(g.actors),verbs=words(g.verbs),objects=words(g.objects),mods=words(g.objectMods),a=g.id+'-action',o=g.id+'-object',t=g.id+'-target';
  nodes[a]={accept:false,edges:[]};nodes[o]={accept:false,edges:[]};nodes[t]={accept:false,edges:[]};
  edge('root',actors,a);edge('actor',actors,a);edge(a,verbs,o);edge(o,objects,'end');edge(o,mods,t);edge(t,objects,'end');
 }
 return {start:'root',nodes};
}
// V1 branches each actor group by action and restricts target and modifier
// sets per action branch. V0 edge order and rank mapping remain unchanged.
function valencyGraph(p){
 const nodes={root:{accept:false,edges:[]},end:{accept:true,edges:[]}};
 const edge=(a,ws,to)=>nodes[a].edges.push({words:[...ws],to});
 const optional=xs=>Array.isArray(xs)&&xs.length===0?[]:words(xs);
 const modifiers=optional(p.modifiers);
 if(modifiers.length){nodes.actor={accept:false,edges:[]};edge('root',modifiers,'actor');}
 for(const [i,g] of p.groups.entries()){
  if(!Array.isArray(g.actions)||!g.actions.length||g.actions.length>32||Object.hasOwn(g,'verbs')||Object.hasOwn(g,'objects')||Object.hasOwn(g,'objectMods'))throw Error('Invalid valency action groups');
  const actors=words(g.actors),a='g'+i+'-action',used=new Set();
  nodes[a]={accept:false,edges:[]};edge('root',actors,a);if(modifiers.length)edge('actor',actors,a);
  for(const [j,action] of g.actions.entries()){
   if(!action||typeof action.id!=='string'||!id.test(action.id)||used.has(action.id))throw Error('Invalid valency action id');
   used.add(action.id);
   const verbs=words(action.verbs),objects=words(action.objects),mods=optional(action.objectMods),o='g'+i+'-o'+j,t='g'+i+'-t'+j;
   nodes[o]={accept:false,edges:[]};edge(a,verbs,o);edge(o,objects,'end');
   if(mods.length){nodes[t]={accept:false,edges:[]};edge(o,mods,t);edge(t,objects,'end');}
  }
 }
 return {start:'root',nodes};
}
// Compact profiles extend the same explicit valency language, with an
// opt-in versioned syntax marker. The old valencyGraph is never rewritten.
function compactGraph(p){
 const graph=valencyGraph(p),nodes=graph.nodes;
 const edge=(a,ws,to)=>{if(ws.length)nodes[a].edges.push({words:[...ws],to});};
 const optional=xs=>Array.isArray(xs)&&!xs.length?[]:words(xs);
 const newNode=id=>{if(Object.hasOwn(nodes,id))throw Error('Duplicate compact state');nodes[id]={accept:false,edges:[]};return id;};
 function targets(start,a,label){
  if(!a||!id.test(a.id))throw Error('Invalid compact action');
  const o=newNode(label+'-object'),verbs=words(a.verbs),objects=words(a.objects),mods=optional(a.objectMods);
  edge(start,verbs,o);edge(o,objects,'end');
  if(mods.length){const t=newNode(label+'-target');edge(o,mods,t);edge(t,objects,'end');}
 }
 // All groups share one subjectless imperative root. The deterministic
 // grammar compiler rejects any collision with other first words.
 let singular=false;
 for(const [i,g] of p.groups.entries()){
  if(!Array.isArray(g.imperatives)||g.imperatives.length>32||!Array.isArray(g.intransitive))throw Error('Invalid compact group');
  for(const [j,a] of g.imperatives.entries())targets('root',a,'imp'+i+'-'+j);
  edge('g'+i+'-action',optional(g.intransitive),'end');
  if(g.singular!==undefined){
   const x=g.singular;
   if(!x||!Array.isArray(x.actions)||!x.actions.length||x.actions.length>32)throw Error('Invalid singular group');
   if(!singular){
    singular=true;newNode('article');newNode('singular-actor');edge('root',['the'],'article');
    const mods=optional(p.modifiers);
    // Avoid unreachable modifier state when no adjectives are available.
    if(mods.length)edge('article',mods,'singular-actor');else delete nodes['singular-actor'];
   }
   const a=newNode('singular-action'+i),actors=words(x.actors);
   edge('article',actors,a);if(nodes['singular-actor'])edge('singular-actor',actors,a);
   for(const [j,action] of x.actions.entries())targets(a,action,'sing'+i+'-'+j);
  }
 }
 // V2 permits independent subject groups for short clauses. They are
 // deliberately separate from the SVO cross-products and their modifiers.
 if(['compact-v2','compact-v3','compact-v4'].includes(p.syntax)){
  if(!Array.isArray(p.shortClauses)||p.shortClauses.length>12)throw Error('Invalid independent short clause groups');
  const used=new Set();
  for(const [i,g] of p.shortClauses.entries()){
   if(!g||!id.test(g.id)||used.has(g.id))throw Error('Invalid short clause group ID');
   used.add(g.id);
   const a=newNode('short'+i);
   edge('root',words(g.actors),a);edge(a,words(g.verbs),'end');
  }
 }else if(p.shortClauses!==undefined)throw Error('Independent short clauses require compact-v2');
 if(['compact-v3','compact-v4'].includes(p.syntax))addCaptions(graph,p);
 else if(p.captionGroups!==undefined)throw Error('Caption groups require explicit caption syntax');
 if(p.syntax==='compact-v4')return overlayPairs(graph,p.extraPairs);
 if(p.extraPairs!==undefined)throw Error('Pair overlays require compact-v4');
 return graph;
}
// Captions are intentional noun phrases, not assertions of complete
// sentence grammar. A hybrid uses root-disjoint descriptor branches.
function addCaptions(graph,p){
 if(!Array.isArray(p.captionGroups)||!p.captionGroups.length||p.captionGroups.length>16)throw Error('Invalid caption groups');
 const used=new Set();
 for(const [i,g] of p.captionGroups.entries()){
  if(!g||!id.test(g.id)||used.has(g.id))throw Error('Invalid caption group ID');
  used.add(g.id);const state='caption'+i;
  if(Object.hasOwn(graph.nodes,state))throw Error('Duplicate caption state');
  graph.nodes[state]={accept:false,edges:[{words:words(g.nouns),to:'end'}]};
  graph.nodes.root.edges.push({words:words(g.descriptors),to:state});
 }
 return graph;
}
function captionGraph(p){
 if(p.groups.length||p.modifiers?.length||p.shortClauses!==undefined)throw Error('Caption-only profile cannot contain clause resources');
 return addCaptions({start:'root',nodes:{root:{accept:false,edges:[]},end:{accept:true,edges:[]}}},p);
}
export function corpusPackReferences(pack){
 if(pack===null||pack===undefined)return [];
 if(typeof pack!=='object'||Array.isArray(pack))throw Error('Invalid corpus pack');
 if(checked.has(pack))return checked.get(pack);
 if(!['BFL-corpus-packs/0','BFL-corpus-packs/1'].includes(pack.schema)||!pack.provenance||typeof pack.provenance!=='object'||!Array.isArray(pack.profiles)||!pack.profiles.length||pack.profiles.length>8)throw Error('Invalid corpus pack manifest');
 const ids=new Set(),refs=[];
 for(const p of pack.profiles){
  if(!p||!['absurd','diligent'].includes(p.mode)||typeof p.id!=='string'||!id.test(p.id)||!p.id.startsWith('corpus-'+p.mode+'-')||ids.has(p.id)||!Array.isArray(p.groups)||(!p.groups.length&&p.syntax!=='caption-v1')||p.groups.length>12)throw Error('Invalid corpus profile');
  ids.add(p.id);const groups=new Set();
  for(const g of p.groups){if(!g||!id.test(g.id)||groups.has(g.id))throw Error('Invalid corpus group');groups.add(g.id);}
  const strict=pack.schema==='BFL-corpus-packs/1';
  if(strict!==p.id.startsWith('corpus-'+p.mode+'-valency-'))throw Error('Valency profile id and pack schema mismatch');
  if(p.syntax!==undefined&&(!strict||!['compact-v1','compact-v2','compact-v3','compact-v4','caption-v1'].includes(p.syntax)||!p.id.includes('-compact-')))throw Error('Invalid compact syntax marker');
  if(p.captionGroups!==undefined&&!['compact-v3','compact-v4','caption-v1'].includes(p.syntax))throw Error('Caption groups require explicit caption syntax');
  if(p.extraPairs!==undefined&&p.syntax!=='compact-v4')throw Error('Pair overlays require compact-v4');
  const g=strict?(p.syntax==='caption-v1'?captionGraph(p):p.syntax?compactGraph(p):valencyGraph(p)):flatGraph(p);compileCountedGrammar(p.id,g);refs.push({id:p.id,style:p.mode,graph:g});
 }
 checked.set(pack,refs);return refs;
}
export function corpusFounders(pack){
 return corpusPackReferences(pack).map(({id,style,graph})=>({id,family:'corpus-source',mode:style,genes:null,build(){
  const g=makeSeed({mode:style,mapping:'spread'});
  if(pack.profiles.find(p=>p.id===id)?.syntax==='compact-v4')g.schema=EXPANDED_SCHEMA;
  g.resources={sentences:[{id,graph:JSON.parse(JSON.stringify(graph))}],stories:[{id:'story',states:[{accept:true,edges:[{grammar:id,to:0,maxWords:pack.profiles.find(p=>p.id===id)?.syntax==='caption-v1'?2:pack.profiles.find(p=>p.id===id)?.syntax?6:5}]}]}]};
  return g;
 }}));
}
