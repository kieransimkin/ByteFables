// Deletion-only refinement; all rank/capacity calculations stay exact.
import {pruneLanguage} from './grammar-language-policy.mjs';
import {compileCountedGrammar} from './counted-grammar.mjs';
import {scoreLexicalStory,validateLexicalEvidence} from './lexical-fitness.mjs';
import {vocabulary} from './style-tailoring.mjs';
const clone=x=>JSON.parse(JSON.stringify(x));
export function auditExclusions(audit,digests){
 if(audit?.schema!=='BFL-style-lexical-audit/0'||!Array.isArray(audit.provenance?.evidenceSha256)||!digests.every(d=>audit.provenance.evidenceSha256.includes(d))||
 !audit.excluded||typeof audit.excluded!=='object'||Array.isArray(audit.excluded)||Object.keys(audit.excluded).length>50000)throw Error('Invalid lexical audit provenance');
 for(const [w,reasons] of Object.entries(audit.excluded))if(!/^[a-z]{1,64}$/.test(w)||!Array.isArray(reasons)||!reasons.length||reasons.some(r=>typeof r!=='string'||!r.length||r.length>100))throw Error('Invalid lexical audit entry');
 return new Set(Object.keys(audit.excluded));
}
export function removeWords(graph,blocked){
 const g=clone(graph);const removed=vocabulary(g).filter(w=>blocked.has(w));
 for(const n of Object.values(g.nodes))for(const e of n.edges)e.words=e.words.filter(w=>!blocked.has(w));
 return {graph:pruneLanguage(g),removed};
}
// Root restriction removes imperative-only branches in the v4 clause packs.
// The depth product prevents short accepted prefixes without altering
// any longer accepted sequence. It retains the original transition order.
export function narrativeGraph(graph,profile,minWords){
 if(!['compact-v1','compact-v2'].includes(profile.syntax)||!Number.isSafeInteger(minWords)||minWords<2||minWords>6)throw Error('Invalid narrative profile');
 compileCountedGrammar('narrative-source',graph);
 const allowed=new Set([...profile.modifiers,...profile.groups.flatMap(g=>g.actors),...(profile.shortClauses??[]).flatMap(g=>g.actors)]);
 if(profile.groups.some(g=>g.singular))allowed.add('the');
 const g=clone(graph);
 for(const e of g.nodes[g.start].edges)e.words=e.words.filter(w=>allowed.has(w));
 const nodes={},memo=new Map();
 function visit(id,depth){
  const key=JSON.stringify([id,depth]);if(memo.has(key))return memo.get(key);
  if(memo.size>=1024)throw Error('Narrative product exceeds node budget');
  const next='n'+memo.size;memo.set(key,next);
  const old=g.nodes[id];
  nodes[next]={accept:old.accept&&depth>=minWords,edges:old.edges.filter(e=>e.words.length).map(e=>({words:e.words,to:visit(e.to,Math.min(minWords,depth+1))}))};
  return next;
 }
 const start=visit(g.start,0);
 return pruneLanguage({start,nodes});
}
// Trim only one role in the broadest experimental noun-fusion product.
// All other semantic groups and their original order are preserved.
export function trimFusion(profile,table,blocked,fraction,role='first'){
 if(!Number.isFinite(fraction)||fraction<=0||fraction>1||!['first','second'].includes(role))throw Error('Invalid fusion trim');
 validateLexicalEvidence(table);
 const p=clone(profile),fusion=p.extraPairs?.find(g=>g.id==='fusion');
 if(!fusion)throw Error('Expected fusion profile');
 const eligible=fusion[role].filter(w=>!blocked.has(w));
 if(!eligible.length)throw Error('Empty eligible fusion role');
 const rank=eligible.map(w=>{const s=scoreLexicalStory(table,w);return {w,score:3*s.familiarity+2*s.phonetic+s.sensory};});
 rank.sort((a,b)=>b.score-a.score||(a.w<b.w?-1:a.w>b.w?1:0));
 const keep=new Set(rank.slice(0,Math.max(1,Math.ceil(eligible.length*fraction))).map(r=>r.w));
 fusion[role]=fusion[role].filter(w=>keep.has(w));
 return p;
}
