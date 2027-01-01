// Width-bound research adapter for parity-delimited stateful genomes.
// No changes to canonical decoding or existing Compact23 default profiles.
import assert from 'node:assert/strict';
import {compileGenome} from './functional-genome.mjs';
import {verifyConstruction} from './functional-certificate.mjs';
import {compileCountedGrammar} from './counted-grammar.mjs';
import {traceFor} from './glimmerfable-bass-ben-stories.mjs';
import {createStatefulWordLayout} from './stateful-word-layout.mjs';
import {createLexicalRecovery} from './compact23-lexical-recovery.mjs';
export function canonicalParity(words,wordCount){
 if(!Array.isArray(words)||words.length!==wordCount||wordCount<2||wordCount>64||!words.every(w=>typeof w==='string'&&/^[a-z]{1,64}$/.test(w)))return null;
 const opening=wordCount%2?3:2;
 const clause=ws=>ws[0][0].toUpperCase()+ws[0].slice(1)+' '+ws.slice(1).join(' ')+'.';
 const clauses=[clause(words.slice(0,opening))];
 for(let i=opening;i<words.length;i+=2)clauses.push(clause(words.slice(i,i+2)));
 return clauses.join(' ');
}
export function createParityRecovery(genome,options={}){
 const c=compileGenome(genome),cert=verifyConstruction(genome);
 assert.equal(cert.status,'construction-verified');
 assert.equal(cert.scheme,'exact-length+affine-bijection+optional-spread');
 const resource=genome.resources,story=resource.stories.find(s=>s.id==='story');
 assert.equal(resource.stories.length,1);assert.ok(story&&!story.states[0].accept);
 const widths=new Map(resource.sentences.map(s=>[s.id,compileCountedGrammar(s.id,s.graph).rows.map(r=>r.words)]));
 // Structural condition proving parity boundaries: opening transitions
 // leave state zero permanently, all reachable tails consume exactly two words.
 for(const [i,s] of story.states.entries())for(const e of s.edges){
  assert.ok(e.to!==0,'Opening may recur');
  const live=widths.get(e.grammar).filter(w=>w<=e.maxWords);
  assert.ok(live.length&&live.every(w=>i===0?[2,3].includes(w):w===2),'Not a parity-delimited story');
 }
 const layout=createStatefulWordLayout(genome),trace=traceFor(resource);
 const vocabulary=new Set(resource.sentences.flatMap(s=>Object.values(s.graph.nodes).flatMap(n=>n.edges.flatMap(e=>e.words))));
 function forSize(size,{grammarPruning=true,surplusRepair=false}={}){
  assert.ok([32,33].includes(size));assert.equal(typeof grammarPruning,'boolean');assert.equal(typeof surplusRepair,'boolean');
  const wordCount=cert.sizes.find(s=>s.size===size).maxWords;
  const candidateAccepts=ws=>{const canonical=canonicalParity(ws,wordCount);return canonical!==null&&trace(canonical)!==null;};
  const recovery=createLexicalRecovery({...options,vocabulary,wordCount,payloadBytes:size,
   inspect:(text,opts)=>{
    if(text.split(' ').length!==wordCount)return {status:'invalid',parseCount:0};
    return layout.inspect(text,opts);
   },candidateAccepts:grammarPruning?candidateAccepts:null,allowExtraWordDeletion:surplusRepair});
  // Optional surplus repair checks joins and deletions together. No whole-word
  // erasure or homophone claim, no attempt to infer the intended payload size.
  return Object.freeze({wordCount,accepts:candidateAccepts,recover(text,{allowRepair=true}={}){
   return recovery.recover(text,{allowRepair,repairProfile:'lexical-order-v2'});
  }});
 }
 return Object.freeze({id:c.id,checksumBits:cert.checksumBits,forSize});
}
