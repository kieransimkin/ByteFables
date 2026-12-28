// Small public-fixture integration; all outcomes recorded, no actual secrets.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {join} from 'node:path';
import {createHash} from 'node:crypto';
import {compileGenome} from './functional-genome.mjs';
import {createCompact23LexicalRecovery} from './compact23-lexical-recovery.mjs';
const input=process.argv[2];
assert.ok(input);
const genome=JSON.parse(readFileSync(join(input,'minimized-mixed.genome.json'),'utf8'));
const codec=compileGenome(genome),route=createCompact23LexicalRecovery(genome);
const results={};
for(let i=0;i<12;i++){
 const payload=createHash('sha256').update('BFL-lexical-recovery-public-fixture/1:'+i).digest('hex');
 const t=codec.run('encode',[payload]).value;
 assert.equal(t.tag,'some');
 const words=t.value.toLowerCase().match(/[a-z]+/g);
 assert.equal(words.length,23);
 const formatted=route.recover(words.join(' .\u00a0').toUpperCase());
 assert.equal(formatted.status,'normalized-payload');assert.equal(formatted.payload,payload);
 const p=words.findIndex(w=>w.length>=4);
 assert.ok(p>=0);
 const changed=w=>words.map((x,j)=>j===p?w:x).join(' ');
 const typo=changed(words[p].slice(0,1)+words[p].slice(2));
 const split=changed(words[p].slice(0,2)+' '+words[p].slice(2));
 const merged=[words[0]+words[1],...words.slice(2)].join(' ');
 for(const [kind,text] of Object.entries({typo,split,merged})){
  const x=route.recover(text,{allowRepair:true});
  const bucket=results[kind]??={correct:0,wrong:0,rejected:0,budget:0};
  if('payload' in x)bucket[x.payload===payload?'correct':'wrong']++;
  else bucket[x.status==='budget'?'budget':'rejected']++;
 }
}
for(const x of Object.values(results)){assert.equal(x.correct+x.wrong+x.rejected+x.budget,12);assert.equal(x.wrong,0);}
console.log(JSON.stringify({schema:'BFL-compact23-lexical-smoke/1',results,warning:'12 public synthetic samples per corruption; no error-rate or human-recall claim.'},null,2));
