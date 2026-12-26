// Broader explicit annotations, derived from the existing authored grammars.
// These are lexical-role hypotheses, NOT independent human annotations.
// Keep the old lexicalAnnotations() and registered wordlists unchanged.
import { lexicalAnnotations } from './conditional-profiles.mjs';
import { denseAbsurdVocabulary } from './dense-absurd.mjs';
import { denseDiligentVocabulary } from './dense-diligent.mjs';

export function sourceAnnotations({expanded=true}={}){
 const rows=new Map();
 function add(role,word,tag,source){
  const key=role+':'+word;
  if(!rows.has(key))rows.set(key,{role,word,tags:new Set(),sources:new Set()});
  rows.get(key).tags.add(tag);rows.get(key).sources.add(source);
 }
 for(const row of lexicalAnnotations()){
  for(const tag of row.tags){
   const parts=tag.split(':'),kind=parts[0],last=parts.at(-1);
   if(kind==='absurd'){
    const mapped={actor:'actor',object:'target',transitive:'action',intransitive:'reaction','actor-modifier':'modifier','object-modifier':'modifier',manner:'manner'}[last];
    if(mapped)add(row.role,row.word,'absurd:'+mapped,'conditional-v0');
   }else if(kind==='diligent'){
    const domain=parts[1]==='records'?'records':parts[1]==='laboratory'?'laboratory':['technical','construction','logistics','safety'].includes(parts[1])?'inspection':null;
    const mapped={actor:'actor',object:'target',transitive:'action','object-modifier':'modifier',followup:'followup'}[last];
    if(domain&&mapped)add(row.role,row.word,'diligent:'+domain+':'+mapped,'conditional-v0');
    if(last==='actor-modifier'||last==='manner')add(row.role,row.word,'diligent:'+last,'conditional-v0');
   }
  }
 }
 if(expanded){
  const v=denseAbsurdVocabulary();
  for(const [field,role,tag] of [['actors','nouns','actor'],['objects','nouns','target'],['verbs','verbs','action'],['modifiers','adjectives','modifier']])
   for(const word of v[field])add(role,word,'absurd:'+tag,'dense-absurd-v0');
  const d=denseDiligentVocabulary();
  for(const word of d.modifiers)add('adjectives',word,'diligent:actor-modifier','dense-diligent-v0');
  for(const g of d.groups)for(const [field,role,tag] of [['actors','nouns','actor'],['objects','nouns','target'],['verbs','verbs','action'],['objectMods','adjectives','modifier']])
   for(const word of g[field])add(role,word,'diligent:'+g.id+':'+tag,'dense-diligent-v0');
 }
 return [...rows.values()].map(r=>({...r,tags:[...r.tags].sort(),sources:[...r.sources].sort()})).sort((a,b)=>a.role<b.role?-1:a.role>b.role?1:a.word<b.word?-1:a.word>b.word?1:0);
}
