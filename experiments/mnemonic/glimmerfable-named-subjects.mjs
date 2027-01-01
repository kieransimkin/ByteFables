// Owner-/dictionary-evidenced character subjects, not invented corpus scores.
import assert from 'node:assert/strict';
const VOWELS=new Set('AA AE AH AO AW AY EH ER EY IH IY OW OY UH UW'.split(' '));
export function namedSubjectSyllables(palette,arm,aliases){
 const out=new Map();
 if(palette.aliasPolicy!=='canonical-character-identity-priority-v1')return out;
 assert.ok(arm.aliasEvidence);
 const allowed=new Set(arm.allowed);
 for(const [word,id] of aliases){
  const r=arm.aliasEvidence[word];
  if(!r||r.selection!=='retained')continue;
  assert.ok(allowed.has(word)&&r.character===id&&r.hasSemanticEvidence&&r.hasPronunciation);
  assert.ok(Array.isArray(r.phones)&&r.phones.length);
  const counts=r.phones.map(p=>p.split(' ').filter(x=>VOWELS.has(x)).length);
  // Conservative maximum across the actual recorded variants.
  if(counts.every(n=>n>=1&&n<=3))out.set(word,Math.max(...counts));
 }
 return out;
}
export function subjectTokenCost(word,depth,scores,syllables,floor,namedSubjects){
 if(depth===0&&namedSubjects.has(word))return namedSubjects.get(word);
 const n=syllables.get(word);
 return scores.has(word)&&scores.get(word)>=floor&&Number.isInteger(n)&&n>=1&&n<=3?n:null;
}
export function auditComponent(words,event,scores,syllables,floor,namedSubjects){
 let cost=0;
 for(const [i,w] of words.entries()){
  const n=subjectTokenCost(w,event?i:-1,scores,syllables,floor,namedSubjects);
  assert.ok(n!==null,'Missing lexical frequency or syllable evidence: '+w);
  cost+=n;
 }
 return cost;
}

// Count role-specific component alternatives without enumerating their words.
// Only the first word of a character-first event is a subject.
export function namedComponentMass(graph,namedSubjects){
 const out=Object.fromEntries([...namedSubjects.keys()].sort().map(w=>[w,[0n,0n]]));
 if(!graph)return out;
 const memo=new Map();
 function suffix(id,left){
  const key=id+':'+left;
  if(memo.has(key))return memo.get(key);
  const node=graph.nodes[id];
  const n=left===0?BigInt(node.accept):node.edges.reduce((sum,e)=>sum+BigInt(e.words.length)*suffix(e.to,left-1),0n);
  memo.set(key,n);return n;
 }
 for(const e of graph.nodes[graph.start].edges)for(const w of e.words)if(Object.hasOwn(out,w)){
  out[w][0]+=suffix(e.to,1);out[w][1]+=suffix(e.to,2);
 }
 return out;
}
