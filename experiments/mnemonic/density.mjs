// Public/synthetic experiments only. Never register these unreviewed codebooks.
// Role disjointness makes template surface languages disjoint; linguistic
// compatibility, countability, verb valency and familiarity are NOT certified.
import { compile, plan, encodeRank, decodeRank } from './candidate.mjs';
import { lexicalAnnotations } from './conditional-profiles.mjs';
import { readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
export function regularPlural(word){
 if(!/^[a-z]{3,62}$/.test(word))return null;
 // Restrict to straightforward regular proposals. No claim of countability.
 if(/(?:s|f|fe|o|um|us|is|on|a)$/.test(word))return null;
 if(/[^aeiou]y$/.test(word))return word.slice(0,-1)+"ies";
 if(/(?:x|z|ch|sh)$/.test(word))return word+"es";
 return word+"s";
}

export function pluralProposals(nouns){
 const existing=new Set(nouns),generated=new Set(),rows=[];
 for(let index=0;index<nouns.length;index++){
  const singular=nouns[index],plural=regularPlural(singular);
  if(!plural||generated.has(plural))continue;
  generated.add(plural);rows.push({index,singular,plural,attested:existing.has(plural)});
 }
 return rows;
}

export function densityPacks(lists,annotations){
 const pluralRows=pluralProposals(lists.nouns);
 const seeds=annotations.filter(r=>r.role==="nouns"&&r.tags.some(t=>t.endsWith(":actor")||t.endsWith(":object"))).map(r=>r.word);
 const stable=a=>[...new Set(a)];
 const variants=[
  {id:"seed-plural-density",nouns:stable(seeds),experimental:"seed nouns with unrestricted legacy verbs/adjectives"},
  {id:"attested-plural-density",nouns:stable([...seeds,...pluralRows.filter(r=>r.attested).map(r=>r.plural)]),experimental:"spelling-pair evidence only"},
  {id:"projected-plural-density",nouns:stable([...seeds,...pluralRows.map(r=>r.plural)]),experimental:"unreviewed generated plurals; optimistic density experiment"}
 ];
 return variants.map(v=>{
  const ns=new Set(v.nouns);
  const verbs=lists.verbs.filter(w=>!ns.has(w)),vs=new Set(verbs);
  const adj=lists.adjectives.filter(w=>!ns.has(w)&&!vs.has(w));
  const templates=["@noun @verb @noun","@adj @noun @verb @noun","@noun @verb @adj @noun","@adj @noun @verb @adj @noun"];
  return {...v,roles:{noun:v.nouns,verb:verbs,adj},templates,pack:compile(v.id,{noun:v.nouns,verb:verbs,adj},templates)};
 });
}
export function loadDensitySources(){
 const lists={},provenance=[];
 for(const [role,count] of [['nouns',16396],['adjectives',10569],['verbs',3554]]){
  const file=readFileSync(new URL('../../src/grammar/wordlists/large-v1/'+role+'.en-gb.txt',import.meta.url));
  const words=file.toString('utf8').trimEnd().split(/\r?\n/);
  if(words.length!==count||new Set(words).size!==count)throw Error('Legacy source changed');
  lists[role]=words;provenance.push({role,sha256:createHash('sha256').update(file).digest('hex')});
 }
 return {lists,provenance};
}
export function benchmarkDensity(){
 const {lists,provenance}=loadDensitySources(),annotations=lexicalAnnotations();
 const packs=densityPacks(lists,annotations);let state=0xd39fabc1,passed=0;
 const report=[];
 for(const v of packs){
  const trials=[];
  for(const size of [32,33,256,264])for(const checkBits of [8,32]){
   const p=plan(v.pack,size*8+checkBits);let sum=0;
   for(let k=0;k<66;k++){
    let x=k===0?0n:k===1?p.target-1n:0n;
    if(k>=2){for(let j=0;j<Math.ceil(p.bits/32);j++){state=(Math.imul(state,1664525)+1013904223)>>>0;x=(x<<32n)|BigInt(state);}x&=p.target-1n;}
    const story=encodeRank(p,x);if(decodeRank(p,story)!==x)throw Error('Density roundtrip failed');
    sum+=story.split(' ').length;passed++;
   }
   trials.push({size,checkBits,maxWords:p.maxWords,meanWords:sum/66});
  }
  report.push({id:v.id,nouns:v.roles.noun.length,verbs:v.roles.verb.length,adjectives:v.roles.adj.length,experimental:v.experimental,trials});
 }
 return {passed,provenance,proposalCount:pluralProposals(lists.nouns).length,report};
}
