// Experimental host-side acceleration for one exact, recognised BFL program.
// Does not alter the canonical VM, genome identity, checksum or search limits.
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {compileCountedGrammar} from './counted-grammar.mjs';
import {compileGenome,SIZES} from './functional-genome.mjs';
import {verifyConstruction} from './functional-certificate.mjs';
import {canonicalJSON} from './functional-ir.mjs';
import {makeExactLengthProgram} from './functional-founders.mjs';
import {createErasureIndex,EXTENDED_ERASURE_LIMIT} from './stateful-parity-erasure.mjs';
import {normalizeLexicalText} from './compact23-lexical-recovery.mjs';
export const RANK_CACHE_LIMIT=16384;
const TOKEN=/^[a-z]{1,64}$/;
export function createCachedParityDecoder(genome,size){
 assert.ok([32,33].includes(size));
 const compiled=compileGenome(genome),certificate=verifyConstruction(genome);
 assert.equal(certificate.status,'construction-verified');
 assert.equal(certificate.scheme,'exact-length+affine-bijection+optional-spread');
 const widths=certificate.sizes.map(r=>r.maxWords),capacities=certificate.sizes.map(r=>r.capacity);
 assert.deepEqual(certificate.sizes.map(r=>r.size),SIZES);
 const checkBytes=certificate.checksumBits/8;
 // Match the entire AST, not just its certificate family or function names.
 // The native arithmetic below is specific to these parameters.
 const expected=makeExactLengthProgram({wordSchedule:widths,checkBytes,multiplier:17,placement:'prefix',spread:true,capacities});
 assert.equal(canonicalJSON(genome.program),canonicalJSON(expected),'Unsupported exact program');
 const i=SIZES.indexOf(size),wordCount=widths[i],C=BigInt(capacities[i]),T=1n<<BigInt(8*(size+checkBytes));
 assert.ok(wordCount>=4&&wordCount<=64&&C>=T);
 const inverse=compiled.run('inverse',[BigInt(size)]).value,shift=0x9e3779b9n;
 assert.equal(17n*inverse%T,1n);
 const grammars=new Map(genome.resources.sentences.map(g=>[g.id,compileCountedGrammar(g.id,g.graph).rows]));
 assert.equal(genome.resources.stories.length,1);
 const story=genome.resources.stories[0];assert.equal(story.id,'story');assert.equal(story.states[0].accept,false);
 const machine=story.states.map((state,j)=>({accept:state.accept,edges:state.edges.flatMap(e=>{
  assert.notEqual(e.to,0,'Opening may recur');
  const rows=grammars.get(e.grammar).filter(r=>r.words<=e.maxWords);
  assert.ok(rows.length&&rows.every(r=>j===0?[2,3].includes(r.words):r.words===2),'Not parity-delimited');
  return rows.map(row=>({row,to:e.to}));
 })}));
 const dp=machine.map(s=>[s.accept?1n:0n]);
 for(let w=1;w<=wordCount;w++)for(const [j,state] of machine.entries())
  dp[j][w]=state.edges.reduce((sum,{row,to})=>sum+(row.words<=w?row.capacity*dp[to][w-row.words]:0n),0n);
 assert.equal(dp[0][wordCount],C);
 // Only query-local cache: no mnemonic fragments retained between sessions.
 function session(){
  const cache=new Map();let hits=0,misses=0;
  function term(state,rem,words){
   const key=state+':'+rem+':'+words.join(' ');
   if(cache.has(key)){hits++;return cache.get(key);}
   misses++;let rank=0n,out=null;
   for(const {row,to} of machine[state].edges){
    if(row.words>rem)continue;
    const tails=dp[to][rem-row.words],r=row.words===words.length?row.rankWords(words):null;
    if(r===null){rank+=row.capacity*tails;continue;}
    if(tails)out={rank:rank+r*tails,to};
    break;
   }
   if(cache.size<RANK_CACHE_LIMIT)cache.set(key,out);
   return out;
  }
  function rankWords(words){
   if(!Array.isArray(words)||words.length!==wordCount||!words.every(w=>typeof w==='string'&&TOKEN.test(w)))return null;
   let state=0,rem=wordCount,rank=0n;
   for(let start=0;start<wordCount;){
    const len=start===0?(wordCount%2?3:2):2;
    const t=term(state,rem,words.slice(start,start+len));
    if(t===null)return null;
    rank+=t.rank;state=t.to;rem-=len;start+=len;
   }
   return rem===0&&machine[state].accept&&rank<C?rank:null;
  }
  function decodeWords(words){
   const r=rankWords(words);if(r===null)return {tag:'none'};
   // Invert floor(y*C/T), and reject unused spread ranks.
   const y=(r*T+C-1n)/C;
   if(y>=T||y*C/T!==r)return {tag:'none'};
   const x=((y+T-shift)%T)*inverse%T;
   const frame=x.toString(16).padStart((size+checkBytes)*2,'0');
   const check=frame.slice(0,checkBytes*2),payload=frame.slice(checkBytes*2);
   const actual=createHash('sha256').update('BFL/0:'+compiled.id,'ascii').update(Buffer.from(payload,'hex')).digest('hex').slice(0,checkBytes*2);
   return actual===check?{tag:'some',value:payload}:{tag:'none'};
  }
  return Object.freeze({rankWords,decodeWords,stats:()=>({hits,misses,entries:cache.size})});
 }
 return Object.freeze({wordCount,id:compiled.id,session});
}

export function createCachedExtendedErasureRecovery(genome,size,{maxCandidates=EXTENDED_ERASURE_LIMIT}={}){
 assert.ok(Number.isInteger(maxCandidates)&&maxCandidates>=1&&maxCandidates<=EXTENDED_ERASURE_LIMIT);
 const decoder=createCachedParityDecoder(genome,size),{wordCount}=decoder,index=createErasureIndex(genome.resources,wordCount);
 function recover(text,{position=null,hint=null}={}){
  const normalized=normalizeLexicalText(text),session=decoder.session();
  const done=result=>({result,stats:session.stats()});
  if(normalized===null||normalized.split(' ').length!==wordCount-1)return done({status:'invalid',examinedCandidates:0});
  const candidates=new Set();
  for(const ws of index.insertions(normalized.split(' '),position,hint)){
   const key=ws.join(' ');if(candidates.has(key))continue;
   if(candidates.size===maxCandidates)return done({status:'budget',examinedCandidates:0,candidateLowerBound:maxCandidates+1});
   candidates.add(key);
  }
  const valid=new Set();let examined=0;
  for(const key of candidates){
   const result=session.decodeWords(key.split(' '));examined++;
   if(result.tag==='some')valid.add(result.value);
   if(valid.size>1)return done({status:'payload-ambiguous',examinedCandidates:examined,candidateCount:candidates.size});
  }
  return done(valid.size?{status:'repaired-payload',payload:[...valid][0],examinedCandidates:examined,candidateCount:candidates.size}:{status:'no-valid-payload',examinedCandidates:examined,candidateCount:candidates.size});
 }
 return Object.freeze({wordCount,recover,session:decoder.session,insertions:index.insertions});
}
