// External corpus-derived research packs. The exact ordered graph is embedded
// in every BFL genome; no corpus, filesystem or NLP model enters the decoder.
import { compileCountedGrammar } from './counted-grammar.mjs';
import { makeSeed } from './functional-seeds.mjs';
const id=/^[a-z][a-z0-9-]{0,63}$/;
const checked=new WeakMap();
function words(xs){
 if(!Array.isArray(xs)||!xs.length||xs.length>6000||xs.some(w=>typeof w!=='string'||!/^[a-z]{1,64}$/.test(w))||new Set(xs).size!==xs.length)throw Error('Invalid source pack word list');
 return [...xs];
}
function graph(p){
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
export function corpusPackReferences(pack){
 if(pack===null||pack===undefined)return [];
 if(typeof pack!=='object'||Array.isArray(pack))throw Error('Invalid corpus pack');
 if(checked.has(pack))return checked.get(pack);
 if(pack.schema!=='BFL-corpus-packs/0'||!pack.provenance||typeof pack.provenance!=='object'||!Array.isArray(pack.profiles)||!pack.profiles.length||pack.profiles.length>8)throw Error('Invalid corpus pack manifest');
 const ids=new Set(),refs=[];
 for(const p of pack.profiles){
  if(!p||!['absurd','diligent'].includes(p.mode)||typeof p.id!=='string'||!id.test(p.id)||!p.id.startsWith('corpus-'+p.mode+'-')||ids.has(p.id)||!Array.isArray(p.groups)||!p.groups.length||p.groups.length>12)throw Error('Invalid corpus profile');
  ids.add(p.id);const groups=new Set();
  for(const g of p.groups){if(!g||!id.test(g.id)||groups.has(g.id))throw Error('Invalid corpus group');groups.add(g.id);}
  const g=graph(p);compileCountedGrammar(p.id,g);refs.push({id:p.id,style:p.mode,graph:g});
 }
 checked.set(pack,refs);return refs;
}
export function corpusFounders(pack){
 return corpusPackReferences(pack).map(({id,style,graph})=>({id,family:'corpus-source',mode:style,genes:null,build(){
  const g=makeSeed({mode:style,mapping:'spread'});
  g.resources={sentences:[{id,graph:JSON.parse(JSON.stringify(graph))}],stories:[{id:'story',states:[{accept:true,edges:[{grammar:id,to:0,maxWords:5}]}]}]};
  return g;
 }}));
}
