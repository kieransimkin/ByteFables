// Archived public synthetic witnesses only; no secret input or network decoder.
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {readFileSync,writeFileSync} from 'node:fs';
import {join} from 'node:path';
import {pathToFileURL} from 'node:url';
import {compileGenome} from './functional-genome.mjs';
import {createParityRecovery} from './stateful-parity-lexical-recovery.mjs';
import {DOMAIN as FIXTURE_DOMAIN} from './glimmerfable-local-scene-density.mjs';
export const DOMAIN='BFL-glimmerfable-width-bound-lexical-recovery/1';
const sha=x=>createHash('sha256').update(x).digest('hex');
const fixture=(size,index)=>Array.from({length:Math.ceil(size/32)},(_,j)=>sha(FIXTURE_DOMAIN+':'+size+':'+index+':'+j)).join('').slice(0,size*2);
export const KINDS=Object.freeze(['letter-deletion','letter-substitution','letter-transposition','word-split','word-join','adjacent-word-swap','adjacent-clause-swap']);
export function mutations(text,index){
 const words=text.slice(0,-1).toLowerCase().split('. ').flatMap(c=>c.split(' '));
 assert.ok(words.length>=4&&Number.isInteger(index)&&index>=0);
 const rotate=xs=>xs.slice(index%xs.length).concat(xs.slice(0,index%xs.length));
 const order=rotate(words.map((_,i)=>i)),out={};
 const wordEdit=(kind,predicate,edit)=>{
  const i=order.find(j=>predicate(words[j]));
  if(i===undefined)return;
  const copy=[...words];copy.splice(i,1,...edit(words[i]));out[kind]=copy.join(' ');
 };
 wordEdit('letter-deletion',w=>w.length>1,w=>[w.slice(0,index%w.length)+w.slice(index%w.length+1)]);
 wordEdit('letter-substitution',()=>true,w=>{const p=index%w.length;return [w.slice(0,p)+(w[p]==='z'?'q':'z')+w.slice(p+1)];});
 wordEdit('letter-transposition',w=>[...w].some((c,i)=>i+1<w.length&&c!==w[i+1]),w=>{const p=[...w].findIndex((c,i)=>i+1<w.length&&c!==w[i+1]);return [w.slice(0,p)+w[p+1]+w[p]+w.slice(p+2)];});
 wordEdit('word-split',w=>w.length>1,w=>{const p=1+index%(w.length-1);return [w.slice(0,p),w.slice(p)];});
 const joinAt=index%(words.length-1);out['word-join']=[...words.slice(0,joinAt),words[joinAt]+words[joinAt+1],...words.slice(joinAt+2)].join(' ');
 const swapAt=order.find(i=>i+1<words.length&&words[i]!==words[i+1]);
 if(swapAt!==undefined){const ws=[...words];[ws[swapAt],ws[swapAt+1]]=[ws[swapAt+1],ws[swapAt]];out['adjacent-word-swap']=ws.join(' ');}
 const clauses=text.slice(0,-1).toLowerCase().split('. ');
 const choices=rotate(clauses.map((_,i)=>i)).filter(i=>i>0&&i+1<clauses.length&&clauses[i]!==clauses[i+1]);
 if(choices.length){const cs=[...clauses],i=choices[0];[cs[i],cs[i+1]]=[cs[i+1],cs[i]];out['adjacent-clause-swap']=cs.join(' ');}
 const original=words.join(' ');
 for(const [k,v] of Object.entries(out)){assert.ok(KINDS.includes(k)&&v!==original);}
 return out;
}
export function classify(result,payload){
 if(result.status==='normalized-payload')return result.payload===payload?'correct-direct':'wrong-direct';
 if(result.status==='repaired-payload')return result.payload===payload?'correct-repair':'wrong-repair';
 assert.ok(!Object.hasOwn(result,'payload'));
 assert.ok(['invalid','no-valid-payload','payload-ambiguous','budget'].includes(result.status),result.status);
 return result.status;
}
function main(){
 const [directory,output,width]=process.argv.slice(2),bits=Number(width);
 assert.ok(directory&&output&&[8,16,24,32].includes(bits));
 const raw=readFileSync(join(directory,'report.json')),report=JSON.parse(raw);
 assert.equal(report.schema,'BFL-glimmerfable-syllable-budget/1');assert.equal(report.bits,bits);
 assert.equal(report.finalModelEligible,false);assert.equal(report.results.length,4);
 const results=[];
 for(const arm of report.results){
  assert.equal(arm.status,'canonical-and-words-only-passed');assert.equal(arm.proof.status,'unambiguous');
  assert.match(arm.id,/^[a-f0-9]{64}$/);
  const genomeRaw=readFileSync(join(directory,arm.id+'.genome.json')),genome=JSON.parse(genomeRaw);
  const c=compileGenome(genome),adapter=createParityRecovery(genome);
  assert.equal(c.id,arm.id);assert.equal(adapter.id,arm.id);assert.equal(adapter.checksumBits,bits);
  assert.deepEqual(arm.witnesses.map(w=>[w.size,w.index]),[32,33].flatMap(size=>Array.from({length:64},(_,i)=>[size,i])));
  const rows=[];
  for(const size of [32,33]){
   const plain=adapter.forSize(size,{grammarPruning:false}),pruned=adapter.forSize(size);
   assert.equal(plain.wordCount,arm.schedule[size===32?0:1]);
   const other=size===32?33:32;
   const wrongWidth=arm.witnesses.find(w=>w.size===other);
   for(const r of [plain,pruned])assert.ok(!Object.hasOwn(r.recover(wrongWidth.text,{allowRepair:false}),'payload'),'Wrong-width direct acceptance');
   for(const w of arm.witnesses.filter(w=>w.size===size&&w.index<16)){
    const payload=fixture(size,w.index);
    assert.equal(sha(w.text),w.textSha256);
    assert.deepEqual(c.run('encode',[payload]).value,{tag:'some',value:w.text});
    const original=w.text.replaceAll('.','').toLowerCase();
    assert.ok(pruned.accepts(original.split(' ')));
    for(const [profile,r] of [['unpruned',plain],['grammar-pruned',pruned]]){
     const normalized=r.recover('  '+w.text.toUpperCase().replaceAll(' ','\t')+'  ');
     assert.equal(classify(normalized,payload),'correct-direct');
     for(const [kind,damaged] of Object.entries(mutations(w.text,w.index))){
      const result=r.recover(damaged),outcome=classify(result,payload);
      const {payload:discard,correctedText:discardText,...diagnostics}=result;
      rows.push({size,index:w.index,kind,profile,originalSha256:w.textSha256,damagedSha256:sha(damaged),outcome,...diagnostics});
     }
    }
   }
  }
  const observed=[];
  for(const size of [32,33])for(const profile of ['unpruned','grammar-pruned'])for(const kind of KINDS){
   const ws=rows.filter(w=>w.size===size&&w.profile===profile&&w.kind===kind);
   assert.ok(ws.length>0);
   const outcomes=Object.fromEntries(['correct-direct','correct-repair','wrong-direct','wrong-repair','invalid','no-valid-payload','payload-ambiguous','budget'].map(k=>[k,ws.filter(w=>w.outcome===k).length]));
   observed.push({size,profile,kind,cases:ws.length,outcomes,meanCandidates:ws.reduce((n,w)=>n+w.examinedCandidates,0)/ws.length,maxCandidates:Math.max(...ws.map(w=>w.examinedCandidates))});
  }
  results.push({policy:arm.policy,mode:arm.mode,genomeId:arm.id,genomeSha256:sha(genomeRaw),schedule:arm.schedule,observed,rows});
 }
 const out={schema:DOMAIN,bits,sourceReportSha256:sha(raw),sourceRun:53150102812,fixturesPerPrimarySize:16,results,selectedModel:null,finalModelEligible:false,humanMemorabilityMeasured:false,limitations:'Finite synthetic error panel. Expected payload size supplied. Exact normalized input wins; a corrupted input can itself be a valid different payload, especially at short checksums. No whole-word erasure, homophone or multi-error repair; no automatic production promotion.'};
 writeFileSync(output,JSON.stringify(out,null,2)+'\n',{flag:'wx'});
 console.log(JSON.stringify({bits,results:results.map(({rows,...r})=>r)},null,2));
 // Ambiguous, budget-exhausted and wrong-direct outcomes are evidence, not
 // grounds to conceal the audit. Wrong repairs of in-family mutations are bugs.
 assert.ok(results.every(r=>r.rows.every(w=>w.outcome!=='wrong-repair')),'Wrong repaired payload in known single-operation panel');
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href)main();
