// Public fixtures only, matched v3/v4; report all results including refusals.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {join} from 'node:path';
import {createHash} from 'node:crypto';
import {compileGenome} from './functional-genome.mjs';
import {createGrammarRepairIndex} from './compact23-lexical-grammar.mjs';
import {createCompact23LexicalRecovery} from './compact23-lexical-recovery.mjs';
const g=JSON.parse(readFileSync(join(process.argv[2],'minimized-mixed.genome.json'),'utf8'));
const homophoneManifest=JSON.parse(readFileSync(process.argv[3],'utf8'));
const codec=compileGenome(g),route=createCompact23LexicalRecovery(g,{homophoneManifest});
const profiles=['lexical-order-homophone-v3','grammar-erasure-v4'];
const results={},insertionCensus=[];
const index=createGrammarRepairIndex(g.resources.sentences[0].graph);
const ledger=JSON.parse(readFileSync(new URL('../../docs/research-paper/compact23-erasure-grammar-census-v1.json',import.meta.url),'utf8'));
for(let i=0;i<24;i++){
 const payload=createHash('sha256').update('BFL-erasure-public-fixture/1:'+i).digest('hex');
 const e=codec.run('encode',[payload]).value;assert.equal(e.tag,'some');
 const w=e.value.toLowerCase().match(/[a-z]+/g);assert.equal(w.length,23);
 const pos=i%w.length;
 const swapped=[...w];const s=w.findIndex((x,j)=>j+1<w.length&&x!==w[j+1]);assert.ok(s>=0);
 [swapped[s],swapped[s+1]]=[swapped[s+1],swapped[s]];
 const deletion=w.filter((_,j)=>j!==pos);
 const census=index.countInsertions(deletion);
 assert.equal(census.exact,true);assert.equal(census.count,ledger.counts[i]);
 insertionCensus.push(census.count);
 const extra=[...w.slice(0,pos),'zzzxxy',...w.slice(pos)];
 const extraKnown=[...w.slice(0,pos),w[(pos+7)%w.length],...w.slice(pos)];
 const t=w.findIndex(x=>x.length>=4);assert.ok(t>=0);
 const typo=w.map((x,j)=>j===t?x.slice(1):x);
 for(const [kind,words] of Object.entries({clean:w,letterDeletion:typo,wordSwap:swapped,missingWord:deletion,extraUnknown:extra,extraKnown})){
  const row=results[kind]??=Object.fromEntries(profiles.map(p=>[p,{correct:0,wrong:0,rejected:0,ambiguous:0,budget:0,examinedCandidates:0,examinedParses:0}]));
  for(const profile of profiles){
   const res=route.recover(words.join(' '),{repairProfile:profile});
   const label='payload' in res?(res.payload===payload?'correct':'wrong'):res.status==='budget'?'budget':res.status==='payload-ambiguous'?'ambiguous':'rejected';
   row[profile][label]++;row[profile].examinedCandidates+=res.examinedCandidates;row[profile].examinedParses+=res.examinedParses;
   if(kind==='clean')assert.equal(res.status,'normalized-payload');
   if(kind==='missingWord'&&profile==='grammar-erasure-v4')assert.equal(res.status,'budget');
  }
 }
}
for(const row of Object.values(results))for(const x of Object.values(row))assert.equal(x.correct+x.wrong+x.rejected+x.ambiguous+x.budget,24);
console.log(JSON.stringify({schema:'BFL-compact23-grammar-erasure-smoke/1',publicSamples:24,profiles,results,insertionCensus,warning:'Finite synthetic fixtures. Missing-word search may exceed budget; no production promotion.'},null,2));
