// Matched public-only pronunciation fixtures. No participant or private data.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {join} from 'node:path';
import {createHash} from 'node:crypto';
import {compileGenome} from './functional-genome.mjs';
import {createCompact23LexicalRecovery} from './compact23-lexical-recovery.mjs';
const input=process.argv[2],manifest=JSON.parse(readFileSync(process.argv[3],'utf8'));
const g=JSON.parse(readFileSync(join(input,'minimized-mixed.genome.json'),'utf8'));
const c=compileGenome(g),route=createCompact23LexicalRecovery(g,{homophoneManifest:manifest});
const reverse=new Map();
for(const [word,alternatives] of Object.entries(manifest.alternatives))for(const target of alternatives){
 const list=reverse.get(target)??[];list.push(word);reverse.set(target,list);
}
const profiles=['lexical-v1','lexical-order-v2','lexical-order-homophone-v3'];
const results=Object.fromEntries(profiles.map(p=>[p,{correct:0,wrong:0,rejected:0,ambiguous:0,budget:0,examinedCandidates:0,examinedParses:0}]));
let sampled=0,eligible=0;
for(let i=0;i<48&&eligible<24;i++){
 sampled++;
 const payload=createHash('sha256').update('BFL-homophone-public-fixture/1:'+i).digest('hex');
 const e=c.run('encode',[payload]).value;assert.equal(e.tag,'some');
 const words=e.value.toLowerCase().match(/[a-z]+/g);assert.equal(words.length,23);
 const eligiblePositions=words.flatMap((w,j)=>reverse.has(w)?[j]:[]);
 if(!eligiblePositions.length)continue;
 eligible++;
 const j=eligiblePositions[i%eligiblePositions.length],alts=reverse.get(words[j]);
 const modified=[...words];modified[j]=alts[i%alts.length];
 for(const profile of profiles){
  const r=route.recover(modified.join(' '),{repairProfile:profile}),row=results[profile];
  const key='payload' in r?(r.payload===payload?'correct':'wrong'):r.status==='budget'?'budget':r.status==='payload-ambiguous'?'ambiguous':'rejected';
  row[key]++;row.examinedCandidates+=r.examinedCandidates;row.examinedParses+=r.examinedParses;
 }
}
assert.ok(eligible>0);
for(const row of Object.values(results))assert.equal(row.correct+row.wrong+row.rejected+row.ambiguous+row.budget,eligible);
console.log(JSON.stringify({schema:'BFL-homophone-smoke/1',sampled,eligible,results,sourceVersion:manifest.sourceVersion,sourceSha256:manifest.sourceSha256,vocabularySha256:manifest.vocabularySha256,warning:'Conditional on existence of a dictionary alternative; not a human or general error-rate estimate.'},null,2));
