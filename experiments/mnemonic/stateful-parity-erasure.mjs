// Exact missing-word grammar census for parity-delimited stateful stories.
// Public research only. A checksum match is not proof of intended entropy.
import assert from 'node:assert/strict';
import {compileCountedGrammar} from './counted-grammar.mjs';
import {compileGenome} from './functional-genome.mjs';
import {verifyConstruction} from './functional-certificate.mjs';
import {canonicalParity,createParityRecovery} from './stateful-parity-lexical-recovery.mjs';
import {normalizeLexicalText,MAX_REPAIR_CANDIDATES} from './compact23-lexical-recovery.mjs';
const TOKEN=/^[a-z]{1,64}$/;
export const CENSUS_LIMIT=100000;
export const EXTENDED_ERASURE_LIMIT=16384;
// Explicit remembered facts about the missing token. Never infer hints
// from a checksum or silently relax a supplied constraint.
export function compileHint(hint=null){
 if(hint===null)return ()=>true;
 assert.ok(hint&&typeof hint==='object'&&!Array.isArray(hint));
 assert.ok(Object.keys(hint).every(k=>['prefix','suffix','length'].includes(k)),'Unknown erasure hint');
 const {prefix='',suffix='',length=null}=hint;
 assert.ok(typeof prefix==='string'&&/^[a-z]{0,64}$/.test(prefix),'Invalid prefix');
 assert.ok(typeof suffix==='string'&&/^[a-z]{0,64}$/.test(suffix),'Invalid suffix');
 assert.ok(length===null||Number.isInteger(length)&&length>=1&&length<=64,'Invalid length');
 assert.ok(length===null||prefix.length<=length&&suffix.length<=length,'Inconsistent hint length');
 return w=>w.startsWith(prefix)&&w.endsWith(suffix)&&(length===null||w.length===length);
}
export function createErasureIndex(resource,wordCount){
 assert.ok(Number.isInteger(wordCount)&&wordCount>=4&&wordCount<=64);
 const story=resource.stories.find(s=>s.id==='story');assert.ok(story);
 const states=structuredClone(story.states);
 const graphs=new Map(resource.sentences.map(s=>{
  const rows=compileCountedGrammar(s.id,s.graph).rows;
  const nodes=new Map(Object.entries(s.graph.nodes).map(([id,n])=>[id,{accept:n.accept,edges:n.edges.map(e=>({to:e.to,words:[...e.words]})),next:new Map(n.edges.flatMap(e=>e.words.map(w=>[w,e.to])))}]));
  return [s.id,{start:s.graph.start,nodes,rows}];
 }));
 const opening=wordCount%2?3:2;
 const lengths=[opening,...Array((wordCount-opening)/2).fill(2)];
 const ranges=[];let offset=0;for(const len of lengths){ranges.push([offset,offset+len]);offset+=len;}
 for(const [i,s] of states.entries())for(const e of s.edges){
  assert.ok(e.to!==0,'Opening may recur');
  const live=graphs.get(e.grammar).rows.filter(r=>r.words<=e.maxWords);
  assert.ok(live.length&&live.every(r=>i===0?[2,3].includes(r.words):r.words===2),'Not parity-delimited');
 }
 function walk(g,id,words){
  for(const w of words){id=g.nodes.get(id)?.next.get(w);if(id===undefined)return undefined;}
  return id;
 }
 function step(state,ws){
  const hits=states[state].edges.filter(e=>{
   const row=graphs.get(e.grammar).rows.find(r=>r.words===ws.length);
   return ws.length<=e.maxWords&&row&&row.rankWords(ws)!==null;
  });
  assert.ok(hits.length<=1,'Ambiguous transition');
  return hits.length?hits[0].to:null;
 }
 function valid(words){return Array.isArray(words)&&words.length===wordCount-1&&words.every(w=>typeof w==='string'&&TOKEN.test(w));}
 function* insertions(words,position=null,hint=null,{distinct=false}={}){
  assert.equal(typeof distinct,'boolean');
  const matches=compileHint(hint);
  assert.ok(valid(words),'Invalid erased tokens');
  assert.ok(position===null||Number.isInteger(position)&&position>=0&&position<wordCount,'Invalid erasure position');
  const positions=position===null?Array.from({length:wordCount},(_,i)=>i):[position];
  for(const pos of positions){
   const k=ranges.findIndex(([a,b])=>a<=pos&&pos<b),[start,end]=ranges[k];
   let state=0;
   for(let i=0;i<k&&state!==null;i++){const [a,b]=ranges[i];state=step(state,words.slice(a,b));}
   if(state===null)continue;
   const before=words.slice(start,pos),after=words.slice(pos,end-1);
   for(const e of states[state].edges){
    const g=graphs.get(e.grammar),len=end-start;
    if(len>e.maxWords||!g.rows.some(r=>r.words===len))continue;
    // The known suffix after this clause must complete from its target.
    let next=e.to;
    for(let i=k+1;i<ranges.length&&next!==null;i++){const [a,b]=ranges[i];next=step(next,words.slice(a-1,b-1));}
    if(next===null||!states[next].accept)continue;
    const node=walk(g,g.start,before);if(node===undefined)continue;
    for(const edge of g.nodes.get(node).edges){
     const dest=walk(g,edge.to,after);
     if(dest===undefined||!g.nodes.get(dest).accept)continue;
     // Inserting the same token anywhere in an adjacent run of that
     // token produces the same sequence. With unknown position, retain
     // only the leftmost insertion. A known position is never shifted.
     for(const w of edge.words)if(matches(w)&&(!distinct||position!==null||pos===0||words[pos-1]!==w))yield [...words.slice(0,pos),w,...words.slice(pos)];
    }
   }
  }
 }
 function* distinctInsertions(words,position=null,hint=null){
  yield* insertions(words,position,hint,{distinct:true});
 }
 function census(words,{position=null,limit=CENSUS_LIMIT,hint=null}={}){
  assert.ok(Number.isInteger(limit)&&limit>=1&&limit<=CENSUS_LIMIT);
  const seen=new Set();
  for(const ws of insertions(words,position,hint)){
   const key=ws.join(' ');if(seen.has(key))continue;
   if(seen.size===limit)return {count:limit+1,exact:false};
   seen.add(key);
  }
  return {count:seen.size,exact:true};
 }
 return Object.freeze({insertions,distinctInsertions,census,wordCount});
}
function makeErasureRecovery(genome,size,maxCandidates,ceiling){
 assert.ok([32,33].includes(size));
 assert.ok(Number.isInteger(maxCandidates)&&maxCandidates>=1&&maxCandidates<=ceiling);
 const c=compileGenome(genome),cert=verifyConstruction(genome);
 assert.equal(cert.status,'construction-verified');
 // Reuse the certified adapter's structural and schedule checks.
 const {wordCount}=createParityRecovery(genome).forSize(size);
 const index=createErasureIndex(genome.resources,wordCount);
 function recover(text,{position=null,hint=null}={}){
  const normalized=normalizeLexicalText(text);
  if(normalized===null||normalized.split(' ').length!==wordCount-1)return {status:'invalid',examinedCandidates:0};
  const candidates=new Set();
  for(const ws of index.insertions(normalized.split(' '),position,hint)){
   const key=ws.join(' ');if(candidates.has(key))continue;
   if(candidates.size===maxCandidates)return {status:'budget',examinedCandidates:0,candidateLowerBound:maxCandidates+1};
   candidates.add(key);
  }
  const valid=new Set();let examined=0;
  for(const key of candidates){
   const result=c.run('decode',[canonicalParity(key.split(' '),wordCount)]).value;examined++;
   if(result.tag==='some'){assert.match(result.value,new RegExp('^[0-9a-f]{'+(2*size)+'}$'));valid.add(result.value);}
   else assert.equal(result.tag,'none');
   if(valid.size>1)return {status:'payload-ambiguous',examinedCandidates:examined,candidateCount:candidates.size};
  }
  return valid.size?{status:'repaired-payload',payload:[...valid][0],examinedCandidates:examined,candidateCount:candidates.size}:{status:'no-valid-payload',examinedCandidates:examined,candidateCount:candidates.size};
 }
 return Object.freeze({wordCount,census:index.census,recover});
}
export function createErasureRecovery(genome,size,{maxCandidates=MAX_REPAIR_CANDIDATES}={}){
 return makeErasureRecovery(genome,size,maxCandidates,MAX_REPAIR_CANDIDATES);
}
// Separate explicit local research route. Neither normal decoding nor the
// standard erasure helper inherits this larger work allowance.
export function createExtendedErasureRecovery(genome,size,{maxCandidates=EXTENDED_ERASURE_LIMIT}={}){
 return makeErasureRecovery(genome,size,maxCandidates,EXTENDED_ERASURE_LIMIT);
}
