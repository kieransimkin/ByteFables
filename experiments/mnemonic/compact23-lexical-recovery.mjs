// Local recovery route for public-fixture qualification; repair defaults on only after direct failure.
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {compileGenome} from './functional-genome.mjs';
import {createGrammarRepairIndex} from './compact23-lexical-grammar.mjs';
import {createPayloadUniqueWordLayout,MAX_PARSES} from './payload-unique-word-layout.mjs';
const ID='b1ad50b6012e86e34be2640263f71c61072343097f49f2694a95c284a7f5b117';
export const MAX_REPAIR_CANDIDATES=256,MAX_REPAIR_PARSES=4096;
export const REPAIR_PROFILES=Object.freeze(['lexical-v1','lexical-order-v2','lexical-order-homophone-v3','grammar-erasure-v4']);
const ALPHABET='abcdefghijklmnopqrstuvwxyz',TOKEN=/^[a-z]{1,64}$/;
export function normalizeLexicalText(text){
 // Explicit allowed characters only. No transliteration, digit removal,
 // accent stripping, arbitrary punctuation removal or Unicode lookalikes.
 if(typeof text!=='string'||text.length>4096||!/^[A-Za-z. \t\r\n\u00a0]+$/.test(text))return null;
 const normalized=text.toLowerCase().replace(/[. \t\r\n\u00a0]+/g,' ').trim();
 if(!normalized||normalized.split(' ').some(w=>!TOKEN.test(w)))return null;
 return normalized;
}
function* singleLetterEdits(w){
 for(let i=0;i<w.length;i++){
  yield w.slice(0,i)+w.slice(i+1);
  for(const c of ALPHABET)if(c!==w[i])yield w.slice(0,i)+c+w.slice(i+1);
  if(i+1<w.length&&w[i]!==w[i+1])yield w.slice(0,i)+w[i+1]+w[i]+w.slice(i+2);
 }
 if(w.length<64)for(let i=0;i<=w.length;i++)for(const c of ALPHABET)yield w.slice(0,i)+c+w.slice(i);
}
export function loadHomophoneIndex(manifest,vocabulary){
 const vocab=new Set(vocabulary),words=[...vocab].sort();
 assert.ok(manifest?.schema==='BFL-homophone-index/1'&&manifest.sourceVersion==='1.1.3'&&manifest.sourceSha256==='81917843c7f44ce2b094ac63873c2c7a4cf802040792c455ba3ca406891c3d22','Invalid pronunciation source');
 assert.equal(manifest.vocabularySha256,createHash('sha256').update(words.join('\n')+'\n','ascii').digest('hex'),'Wrong homophone vocabulary');
 assert.equal(manifest.vocabularySize,words.length);
 assert.ok(Number.isInteger(manifest.pronouncedVocabularySize)&&manifest.pronouncedVocabularySize>=0&&manifest.pronouncedVocabularySize<=words.length);
 const entries=Object.entries(manifest.alternatives??{});assert.ok(entries.length<=200000);
 const index=new Map();
 for(const [word,alternatives] of entries){
  assert.ok(TOKEN.test(word)&&Array.isArray(alternatives)&&alternatives.length>0&&alternatives.length<=64&&new Set(alternatives).size===alternatives.length);
  assert.ok(alternatives.every(w=>typeof w==='string'&&w!==word&&vocab.has(w)));
  index.set(word,Object.freeze([...alternatives]));
 }
 return index;
}
// All candidates are enumerated before accepting any repair. Exactly one
// edit operation; no semantic substitutions or combinations of edits.
export function createLexicalRecovery({vocabulary,inspect,wordCount,payloadBytes,homophoneManifest=null,grammarRepair=null,candidateAccepts=null,allowExtraWordDeletion=false,maxCandidates=MAX_REPAIR_CANDIDATES,maxTotalParses=MAX_REPAIR_PARSES}){
 assert.ok(vocabulary&&typeof vocabulary[Symbol.iterator]==='function');
 assert.equal(typeof inspect,'function');
 assert.ok(candidateAccepts===null||typeof candidateAccepts==='function');
 assert.equal(typeof allowExtraWordDeletion,'boolean');
 assert.ok(Number.isInteger(wordCount)&&wordCount>=2&&wordCount<=64);
 assert.ok(Number.isInteger(payloadBytes)&&payloadBytes>=1&&payloadBytes<=33);
 assert.ok(Number.isInteger(maxCandidates)&&maxCandidates>=1&&maxCandidates<=MAX_REPAIR_CANDIDATES);
 assert.ok(Number.isInteger(maxTotalParses)&&maxTotalParses>=1&&maxTotalParses<=MAX_REPAIR_PARSES);
 const vocab=new Set(vocabulary);
 assert.ok(vocab.size>0&&[...vocab].every(w=>typeof w==='string'&&TOKEN.test(w)));
 const homophones=homophoneManifest===null?null:loadHomophoneIndex(homophoneManifest,vocab);
 const validPayload=p=>typeof p==='string'&&p.length===2*payloadBytes&&/^[0-9a-f]+$/.test(p);
 function recover(text,{allowRepair=true,repairProfile='lexical-v1'}={}){
  assert.equal(typeof allowRepair,'boolean');
  assert.ok(REPAIR_PROFILES.includes(repairProfile),'Unknown repair profile');
  const grammarAware=repairProfile==='grammar-erasure-v4';
  if(repairProfile==='lexical-order-homophone-v3'||grammarAware)assert.ok(homophones,'Homophone evidence required');
  if(grammarAware)assert.ok(typeof grammarRepair?.accepts==='function'&&typeof grammarRepair?.insertions==='function','Grammar evidence required');
  const normalized=normalizeLexicalText(text);
  let parses=0,examined=0;
  const result=(status,more={})=>({status,examinedCandidates:examined,examinedParses:parses,...more});
  if(normalized===null)return result('invalid');
  const tokens=normalized.split(' ');
  if(Math.abs(tokens.length-wordCount)>1)return result('invalid');
  const check=sequence=>{
   if(parses>=maxTotalParses)return {status:'budget'};
   const limit=Math.min(MAX_PARSES,maxTotalParses-parses);
   const r=inspect(sequence,{maxParses:limit});
   examined++;
   assert.ok(['invalid','no-valid-payload','unique-payload','payload-ambiguous','budget'].includes(r.status),'Unexpected adapter status');
   if(r.status==='budget')return r;
   assert.ok(Number.isInteger(r.parseCount)&&r.parseCount>=0&&r.parseCount<=limit,'Invalid parse accounting');
   parses+=r.parseCount;
   if(r.status==='unique-payload')assert.ok(validPayload(r.payload),'Unexpected payload width');
   return r;
  };
  if(tokens.length===wordCount){
   const r=check(normalized);
   // Exact normalized input takes precedence. Never alter an already valid
   // input, or use repair to resolve an ambiguous/incomplete exact search.
   if(r.status==='unique-payload')return result('normalized-payload',{payload:r.payload});
   if(r.status==='budget'||r.status==='payload-ambiguous')return result(r.status);
  }
  if(!allowRepair)return result('no-valid-payload');
  const candidates=new Map();
  let overflow=false;
  function add(ws,kind){
   if(overflow||ws.length!==wordCount||!ws.every(w=>vocab.has(w)))return;
   const seq=ws.join(' ');
   if(seq===normalized)return;
   if(candidates.has(seq)){candidates.get(seq).add(kind);return;}
   // Proven impossible grammatical sequences cannot contain a valid payload.
   // Only v4 changes the candidate accounting; older profiles stay identical.
   if(grammarAware&&!grammarRepair.accepts(ws))return;
   if(candidateAccepts&&!candidateAccepts(ws))return;
   if(candidates.size>=maxCandidates){overflow=true;return;}
   candidates.set(seq,new Set([kind]));
  }
  if(tokens.length===wordCount){
   for(let i=0;i<tokens.length&&!overflow;i++){
    if(tokens.some((w,j)=>j!==i&&!vocab.has(w)))continue;
    for(const w of singleLetterEdits(tokens[i])){
     if(vocab.has(w))add([...tokens.slice(0,i),w,...tokens.slice(i+1)],'single-letter-edit');
     if(overflow)break;
    }
   }
   if((repairProfile==='lexical-order-homophone-v3'||grammarAware)&&!overflow){
    for(let i=0;i<tokens.length&&!overflow;i++){
     if(tokens.some((w,j)=>j!==i&&!vocab.has(w)))continue;
     for(const w of homophones.get(tokens[i])??[])add([...tokens.slice(0,i),w,...tokens.slice(i+1)],'homophone-substitution');
    }
   }
   if(repairProfile!=='lexical-v1'&&!overflow&&tokens.every(w=>vocab.has(w))){
    // Enumerate every adjacent pair of words or possible adjacent 2/3-word
    // clauses. Do not trust punctuation or guess a single segmentation.
    // The union is checked with the same limits as letter repairs.
    for(let i=0;i+1<tokens.length&&!overflow;i++)add([...tokens.slice(0,i),tokens[i+1],tokens[i],...tokens.slice(i+2)],'adjacent-word-swap');
    for(let i=0;i+3<tokens.length&&!overflow;i++)for(const left of [2,3])for(const right of [2,3]){
     if(i+left+right>tokens.length)continue;
     add([...tokens.slice(0,i),...tokens.slice(i+left,i+left+right),...tokens.slice(i,i+left),...tokens.slice(i+left+right)],'adjacent-clause-swap');
    }
   }
  }else if(tokens.length===wordCount-1){
   for(let i=0;i<tokens.length&&!overflow;i++){
    const w=tokens[i];
    for(let j=1;j<w.length&&!overflow;j++)add([...tokens.slice(0,i),w.slice(0,j),w.slice(j),...tokens.slice(i+1)],'split-word');
   }
   if(grammarAware&&!overflow&&tokens.every(w=>vocab.has(w)))for(const ws of grammarRepair.insertions(tokens)){
    add(ws,'missing-word-insertion');if(overflow)break;
   }
  }else{
   for(let i=0;i+1<tokens.length&&!overflow;i++)add([...tokens.slice(0,i),tokens[i]+tokens[i+1],...tokens.slice(i+2)],'join-words');
   if(grammarAware||allowExtraWordDeletion)for(let i=0;i<tokens.length&&!overflow;i++)add([...tokens.slice(0,i),...tokens.slice(i+1)],'extra-word-deletion');
  }
  if(overflow)return result('budget',{reason:'candidate-limit'});
  const valid=new Set(),kinds=new Set();let repairedText=null,validCandidates=0;
  for(const [candidate,repairKinds] of candidates){
   const r=check(candidate);
   if(r.status==='budget')return result('budget',{reason:'parse-limit'});
   if(r.status==='payload-ambiguous')return result('payload-ambiguous');
   if(r.status==='unique-payload'){
    valid.add(r.payload);for(const kind of repairKinds)kinds.add(kind);validCandidates++;repairedText=candidate;
    if(valid.size>1)return result('payload-ambiguous');
   }
  }
  if(!valid.size)return result('no-valid-payload');
  return result('repaired-payload',{payload:valid.values().next().value,repairKinds:[...kinds],validCandidates,
   ...(validCandidates===1?{correctedText:repairedText}:{})});
 }
 return Object.freeze({recover});
}
export function createCompact23LexicalRecovery(genome,options={}){
 // No change to the frozen genome or canonical inverse. Restrict this pilot
 // to the 256-bit / 23-word case; do not interpret a typo as another width.
 assert.equal(compileGenome(genome).id,ID,'Wrong frozen Compact23 genome');
 const graph=genome.resources.sentences[0].graph;
 const vocabulary=new Set(Object.values(graph.nodes).flatMap(n=>n.edges.flatMap(e=>e.words)));
 const adapter=createPayloadUniqueWordLayout(genome);
 return createLexicalRecovery({...options,vocabulary,inspect:adapter.inspect,grammarRepair:createGrammarRepairIndex(graph),wordCount:23,payloadBytes:32});
}
