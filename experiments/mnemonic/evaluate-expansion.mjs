// Public corpus-backed candidate search only; no model-inferred pack is registered.
import { readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { researchGraphDefinition, graphDefinition } from './conditional-profiles.mjs';
import { compileCountedGrammar } from './counted-grammar.mjs';
import { plan, encodeRank, decodeRank } from './candidate.mjs';

export function evaluateExpansion(proposals){
 const results=[];
 for(const style of ['absurd','diligent']){
  const id=style+'-conditional-en-gb';
  const baseline=compileCountedGrammar(id,graphDefinition(id));
  for(const threshold of [0.25,0.5,0.75]){
   const {spec,added,excluded}=researchGraphDefinition(id,proposals,threshold);
   const pack=compileCountedGrammar(style+'-expansion-research',spec);
   const capacities=[];
   for(const size of [32,33,256,264])for(const checkBits of [8,32]){
    const bits=size*8+checkBits,p=plan(pack,bits),b=plan(baseline,bits);
    for(const x of [0n,1n,p.target/3n,p.target-1n])if(decodeRank(p,encodeRank(p,x))!==x)throw Error('Expansion rank mismatch');
    capacities.push({size,checkBits,baselineWords:b.maxWords,candidateWords:p.maxWords});
   }
   results.push({style,threshold,added:added.length,excluded,capacities});
  }
 }
 return results;
}

export function readProposals(raw){
 const lines=raw.trim().split(/\r?\n/).map(l=>JSON.parse(l));
 const provenance=lines.shift();
 if(provenance?.type!=='provenance'||provenance.model!=='semantic-centroid-v0'||provenance.stats?.proposals!==lines.length)throw Error('Invalid proposal provenance');
 return {provenance,proposals:lines};
}

export function evaluateExpansionFile(path){
 const raw=readFileSync(path,'utf8'),{provenance,proposals}=readProposals(raw);
 return {sourceSha256:createHash('sha256').update(raw).digest('hex'),provenance,candidates:evaluateExpansion(proposals)};
}
