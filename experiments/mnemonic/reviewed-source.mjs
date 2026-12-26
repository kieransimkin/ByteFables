// Versioned editorial source expansion; never change a previous codebook.
import { readFileSync } from 'node:fs';
import { denseAbsurdVocabulary,denseAbsurdGraph } from './dense-absurd.mjs';
import { denseDiligentVocabulary,denseDiligentGraph } from './dense-diligent.mjs';
const data=JSON.parse(readFileSync(new URL('./source-review-v1.json',import.meta.url),'utf8'));
if(data.schema!=='BFL-source-review/1'||!Array.isArray(data.decisions))throw Error('Invalid review manifest');
const seen=new Set();
for(const r of data.decisions){
 const k=r.role+':'+r.tag+':'+r.word;
 if(seen.has(k)||!['nouns','verbs','adjectives'].includes(r.role)||!/^[a-z]+$/.test(r.word)||!['accept','reject'].includes(r.decision)||typeof r.reason!=='string'||!r.reason||typeof r.source!=='string'||!r.source)throw Error('Invalid review decision');
 seen.add(k);
}
const approved=tag=>data.decisions.filter(r=>r.tag===tag&&r.decision==='accept').map(r=>r.word);
const rejected=tag=>new Set(data.decisions.filter(r=>r.tag===tag&&r.decision==='reject').map(r=>r.word));
const expand=(base,tag)=>[...new Set([...base,...approved(tag)])].filter(w=>!rejected(tag).has(w)).sort();
export function reviewedAbsurdVocabulary(){
 const base=denseAbsurdVocabulary();
 const actors=expand(base.actors,'absurd:actor'),objects=expand(base.objects,'absurd:target').filter(w=>!actors.includes(w));
 const verbs=expand(base.verbs,'absurd:action').filter(w=>!actors.includes(w)&&!objects.includes(w));
 const modifiers=expand(base.modifiers,'absurd:modifier').filter(w=>!actors.includes(w)&&!objects.includes(w)&&!verbs.includes(w));
 return {actors,objects,verbs,modifiers};
}
export function reviewedDiligentVocabulary(){
 const base=denseDiligentVocabulary(),seen=new Set();
 return {modifiers:[...base.modifiers],groups:base.groups.map(g=>{
  const prefix='diligent:'+g.id+':';
  const actors=expand(g.actors,prefix+'actor').filter(w=>{
   if(seen.has(w)||base.modifiers.includes(w))return false;seen.add(w);return true;
  });
  const verbs=expand(g.verbs,prefix+'action'),objects=expand(g.objects,prefix+'target');
  return {...g,actors,verbs,objects,objectMods:g.objectMods.filter(w=>!objects.includes(w))};
 })};
}
function setEdge(graph,from,to,words){
 const e=graph.nodes[from]?.edges.find(e=>e.to===to);
 if(!e||!words.length)throw Error('Invalid reviewed graph edge');
 e.words=[...words];
}
export function reviewedAbsurdGraph({triplesOnly=false}={}){
 const g=denseAbsurdGraph({triplesOnly}),v=reviewedAbsurdVocabulary();
 setEdge(g,'root','verb',v.actors);setEdge(g,'verb','object',v.verbs);setEdge(g,'object','end',v.objects);
 if(!triplesOnly){
  setEdge(g,'root','actor',v.modifiers);setEdge(g,'actor','verb',v.actors);setEdge(g,'object','target',v.modifiers);setEdge(g,'target','end',v.objects);
 }
 return g;
}
export function reviewedDiligentGraph({triplesOnly=false}={}){
 const g=denseDiligentGraph({triplesOnly}),v=reviewedDiligentVocabulary();
 for(const group of v.groups){
  const {id,actors,verbs,objects,objectMods}=group,action=id+'-action',object=id+'-object',target=id+'-target';
  setEdge(g,'root',action,actors);setEdge(g,action,object,verbs);setEdge(g,object,'end',objects);
  if(!triplesOnly){setEdge(g,'actor',action,actors);setEdge(g,object,target,objectMods);setEdge(g,target,'end',objects);}
 }
 return g;
}
export function sourceReview(){return JSON.parse(JSON.stringify(data));}
