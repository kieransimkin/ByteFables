// Experimental explicit streamed search; does not alter existing limits.
// No candidate sentence collection or persistent mnemonic data.
import assert from 'node:assert/strict';
import {createErasureIndex,CENSUS_LIMIT} from './stateful-parity-erasure.mjs';
import {createCachedParityDecoder} from './stateful-parity-cached-decoder.mjs';
import {normalizeLexicalText} from './compact23-lexical-recovery.mjs';
export const STREAMED_ERASURE_LIMIT=CENSUS_LIMIT;
export function countDistinct(factory,limit){
 assert.equal(typeof factory,'function');
 assert.ok(Number.isInteger(limit)&&limit>=1&&limit<=STREAMED_ERASURE_LIMIT);
 let count=0;
 for(const _ of factory()){
  if(++count>limit)return {count,exact:false};
 }
 return {count,exact:true};
}
export function verifyDistinct(factory,decode,limit){
 // Complete first pass before checksum evaluation, with constant
 // candidate storage. Second pass must enumerate the identical sequence.
 const census=countDistinct(factory,limit);
 if(!census.exact)return {status:'budget',examinedCandidates:0,candidateLowerBound:census.count};
 const valid=new Set();let examined=0;
 for(const ws of factory()){
  assert.ok(++examined<=census.count,'Candidate stream changed');
  const result=decode(ws);
  if(result.tag==='some')valid.add(result.value);
  else assert.equal(result.tag,'none');
  if(valid.size>1)return {status:'payload-ambiguous',examinedCandidates:examined,candidateCount:census.count};
 }
 assert.equal(examined,census.count,'Candidate stream changed');
 return valid.size?{status:'repaired-payload',payload:[...valid][0],examinedCandidates:examined,candidateCount:census.count}:{status:'no-valid-payload',examinedCandidates:examined,candidateCount:census.count};
}
export function createStreamedErasureRecovery(genome,size,{maxCandidates=STREAMED_ERASURE_LIMIT}={}){
 assert.ok(Number.isInteger(maxCandidates)&&maxCandidates>=1&&maxCandidates<=STREAMED_ERASURE_LIMIT);
 const decoder=createCachedParityDecoder(genome,size),{wordCount}=decoder,index=createErasureIndex(genome.resources,wordCount);
 function recover(text,{position=null,hint=null}={}){
  const normalized=normalizeLexicalText(text),session=decoder.session();
  const done=result=>({result,stats:session.stats()});
  if(normalized===null||normalized.split(' ').length!==wordCount-1)return done({status:'invalid',examinedCandidates:0});
  const words=normalized.split(' ');
  const factory=()=>index.distinctInsertions(words,position,hint);
  return done(verifyDistinct(factory,session.decodeWords,maxCandidates));
 }
 return Object.freeze({wordCount,recover,distinctInsertions:index.distinctInsertions});
}
