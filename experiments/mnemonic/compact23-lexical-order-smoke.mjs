// Matched public-fixture screen: compare the old lexical-only default
// against a union of lexical, adjacent word and possible clause swaps.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {join} from 'node:path';
import {createHash} from 'node:crypto';
import {compileGenome} from './functional-genome.mjs';
import {createCompact23LexicalRecovery} from './compact23-lexical-recovery.mjs';
const input=process.argv[2];assert.ok(input);
const genome=JSON.parse(readFileSync(join(input,'minimized-mixed.genome.json'),'utf8'));
const codec=compileGenome(genome),route=createCompact23LexicalRecovery(genome);
const profiles=['lexical-v1','lexical-order-v2'],results={};
const tally=()=>({correct:0,wrong:0,rejected:0,ambiguous:0,budget:0,examinedCandidates:0,examinedParses:0});
function outcome(r,expected){
 if('payload' in r)return r.payload===expected?'correct':'wrong';
 return r.status==='budget'?'budget':r.status==='payload-ambiguous'?'ambiguous':'rejected';
}
for(let i=0;i<24;i++){
 const payload=createHash('sha256').update('BFL-order-recovery-public-fixture/1:'+i).digest('hex');
 const t=codec.run('encode',[payload]).value;assert.equal(t.tag,'some');
 const clauses=t.value.toLowerCase().split('.').map(s=>s.trim()).filter(Boolean);
 assert.ok(clauses.every(s=>[2,3].includes(s.split(' ').length)));
 const words=clauses.join(' ').split(' ');assert.equal(words.length,23);
 const pairs=words.flatMap((w,j)=>j+1<words.length&&w!==words[j+1]?[j]:[]);
 assert.ok(pairs.length);
 const j=pairs[i%pairs.length],swapped=[...words];[swapped[j],swapped[j+1]]=[swapped[j+1],swapped[j]];
 const c=i%(clauses.length-1),blocks=[...clauses];[blocks[c],blocks[c+1]]=[blocks[c+1],blocks[c]];
 const p=words.findIndex(w=>w.length>=4);assert.ok(p>=0);
 const typo=[...words];typo[p]=typo[p].slice(0,1)+typo[p].slice(2);
 const inputs={clean:words.join(' '),letterDeletion:typo.join(' '),wordSwap:swapped.join(' '),clauseSwap:blocks.join(' ')};
 for(const [kind,text] of Object.entries(inputs)){
  const row=results[kind]??={profiles:Object.fromEntries(profiles.map(k=>[k,tally()])),gained:0,lost:0};
  const outcomes=[];
  for(const profile of profiles){
   const result=route.recover(text,{repairProfile:profile});
   const label=outcome(result,payload),bucket=row.profiles[profile];
   bucket[label]++;bucket.examinedCandidates+=result.examinedCandidates;bucket.examinedParses+=result.examinedParses;
   outcomes.push(label);
   if(kind==='clean')assert.equal(result.status,'normalized-payload');
  }
  if(outcomes[0]!=='correct'&&outcomes[1]==='correct')row.gained++;
  if(outcomes[0]==='correct'&&outcomes[1]!=='correct')row.lost++;
 }
}
for(const row of Object.values(results))for(const p of profiles){
 const x=row.profiles[p];assert.equal(x.correct+x.wrong+x.rejected+x.ambiguous+x.budget,24);
}
console.log(JSON.stringify({schema:'BFL-compact23-order-smoke/1',publicSamples:24,profiles,results,
 warning:'Small paired synthetic screen. No human recall or false-acceptance rate estimate; no automatic profile promotion.'},null,2));
