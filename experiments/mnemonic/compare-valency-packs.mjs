// Compare exact declared sentence languages and generate balanced, explicitly
// policy-labelled contextual contrasts. This is NOT human acceptability data.
import { readFileSync,writeFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { corpusPackReferences } from './corpus-source-packs.mjs';
import { compileCountedGrammar } from './counted-grammar.mjs';
import { randomSource } from './evolve-functional.mjs';
const [oldPath,newPath,contrastPath]=process.argv.slice(2);
if(!oldPath||!newPath||!contrastPath)throw Error('Usage: compare-valency-packs.mjs old.json valency.json contrasts.jsonl');
const oldRaw=readFileSync(oldPath,'utf8'),newRaw=readFileSync(newPath,'utf8'),old=JSON.parse(oldRaw),next=JSON.parse(newRaw);
const refs=p=>new Map(corpusPackReferences(p).map(r=>[r.id,compileCountedGrammar(r.id,r.graph)]));
const baseline=refs(old),strict=refs(next),hash=s=>createHash('sha256').update(s).digest('hex');
const accepts=(r,ws)=>r.rows.some(row=>row.rankWords(ws)!==null);
const cap=r=>Object.fromEntries(r.rows.map(row=>[row.words,row.capacity.toString()]));
const comparisons=next.profiles.map(p=>{
 const prior=p.id.includes('-familiar-')?'corpus-absurd-familiar':'corpus-'+p.mode+'-wide',b=baseline.get(prior),n=strict.get(p.id);
 if(!b||!n)throw Error('Missing comparison');
 return {profile:p.id,baseline:prior,before:cap(b),after:cap(n),tripleCapacityFraction:Number(n.rows.find(r=>r.words===3).capacity)/Number(b.rows.find(r=>r.words===3).capacity)};
});
const observed=[
 {text:'Dainty plies rewarded hustlers.',mode:'absurd'},
 {text:'Attentive geologists explored bloods.',mode:'diligent'},
 {text:'Radiographers monitored trumps.',mode:'diligent'},
 {text:'Big sausages frequented midgets.',mode:'absurd'},
 {text:'Bananas protected bookies.',mode:'absurd'}
];
const cases=observed.map(({text,mode})=>{
 const ws=text.slice(0,-1).toLowerCase().split(' ');
 return {text,broad:accepts(baseline.get('corpus-'+mode+'-wide'),ws),strict:next.profiles.filter(p=>p.mode===mode).filter(p=>accepts(strict.get(p.id),ws)).map(p=>p.id)};
});
if(cases.some(r=>r.strict.length))throw Error('Known unsuitable benchmark example remains in strict language: '+JSON.stringify(cases));
const rand=randomSource(0x56414c45),data=[],seen=new Set();
// Hold out entire verbs per normalized surface, across profiles and domains.
// The split is deterministic and does not use the scores or labels.
const splitFor=verb=>parseInt(hash('valency-contrast-v1:'+verb).slice(0,8),16)%5===0?'holdout':'train';
for(const p of next.profiles.filter(p=>!p.id.includes('-familiar-'))){
 const r=strict.get(p.id);
 for(const g of p.groups){
  const allTargets=[...new Set(g.actions.flatMap(a=>a.objects))].sort();
  for(const a of g.actions){
   const good=new Set(a.objects),bad=allTargets.filter(w=>!good.has(w));
   if(!bad.length)continue;
   for(const verb of a.verbs)for(let i=0;i<4;i++){
    const actor=g.actors[rand(g.actors.length)],target=a.objects[rand(a.objects.length)],wrong=bad[rand(bad.length)];
    const positive=[actor,verb,target],negative=[actor,verb,wrong];
    if(!accepts(r,positive)||accepts(r,negative))throw Error('Policy contrast label inconsistent with exact grammar');
    const key=positive.join(' ')+'|'+negative.join(' ');
    if(seen.has(key))continue;seen.add(key);
    const sentence=ws=>ws.join(' ').replace(/^./,c=>c.toUpperCase())+'.';
    const reversed=rand(2)===1,left=sentence(reversed?negative:positive),right=sentence(reversed?positive:negative);
    data.push({profile:p.id,domain:g.id,action:a.id,verb,group:'verb-'+verb,split:splitFor(verb),left,right,choice:reversed?'right':'left',source:'synthetic-valency-policy-v1',labelMeaning:'declared-action-target-membership'});
   }
  }
 }
}
if(!data.length||!data.some(r=>r.split==='holdout')||!data.some(r=>r.split==='train'))throw Error('Insufficient contextual contrasts');
const splitCounts=Object.fromEntries(['train','holdout'].map(s=>[s,{pairs:data.filter(r=>r.split===s).length,verbs:new Set(data.filter(r=>r.split===s).map(r=>r.verb)).size}]));
const manifest={type:'provenance',schema:'BFL-valency-contrasts/1',packsSha256:hash(newRaw),split:'sha256 surface verb modulo five; not lemma-family-independent',warning:'These preferences are policy membership labels only. Rejected pairs can be valid English. No human labels or recall outcomes.'};
writeFileSync(contrastPath,[JSON.stringify(manifest),...data.map(x=>JSON.stringify(x))].join('\n')+'\n');
console.log(JSON.stringify({schema:'BFL-valency-comparison/1',baselineSha256:hash(oldRaw),valencySha256:hash(newRaw),comparisons,cases,contrastPairs:data.length,splitCounts,warning:manifest.warning},null,2));
