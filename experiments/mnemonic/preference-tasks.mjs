// Blinded local comparison task builder. Only public synthetic fixture inputs.
import { createHash } from 'node:crypto';
import { compileGenome,validateCandidate,syntheticFixtures } from './functional-genome.mjs';
import { founderCatalogue } from './functional-founders.mjs';
import { predictQuality,CRITERIA } from './quality-model.mjs';
import { randomSource } from './evolve-functional.mjs';
const hash=s=>createHash('sha256').update(s).digest('hex');
const norm=s=>s.trim().toLowerCase().replace(/\s+/g,' ');
export function createPreferenceTasks(model,{criterion='cool',count=24,seed=123,labels=null,existing=null}={}){
 if(!CRITERIA.includes(criterion)||!Number.isSafeInteger(count)||count<4||count>100||!Number.isSafeInteger(seed))throw Error('Invalid task options');
 const rand=randomSource(seed),reserved=new Set((labels?.rows??[]).map(r=>norm(r.text)));
 for(const r of existing?.rows??[]){reserved.add(norm(r.left));reserved.add(norm(r.right));}
 const pools={train:[],holdout:[]},seen=new Set(reserved);
 // Keep the complete sentence pools disjoint across splits; the same founder
 // may appear in each, so this is not a held-out algorithm-family experiment.
 for(const split of ['train','holdout']){
  const fixtures=syntheticFixtures(2,seed^(split==='train'?0x123abc:0x9917d));
  for(const row of founderCatalogue()){
   try{
    const g=row.build();if(validateCandidate(g,{samples:0}).status!=='tested')continue;
    const c=compileGenome(g);
    for(const x of fixtures.filter(x=>x.length===64||x.length===66).slice(-2)){
     const out=c.run('encode',[x]).value;
     if(out.tag!=='some')continue;
     const sentences=out.value.split('. ').map(s=>s.endsWith('.')?s:s+'.');
     // Sample at most two distinct sentences from each synthetic story.
     for(let i=0;i<Math.min(2,sentences.length);i++){
      const s=sentences[rand(sentences.length)],key=norm(s);
      if(seen.has(key)||s.split(' ').length<2)continue;
      seen.add(key);pools[split].push({text:s,family:row.family,score:predictQuality(model,s)[criterion]});
     }
    }
   }catch{}
  }
 }
 const tasks=[];
 for(const [split,n] of [['train',count-Math.max(1,Math.floor(count/4))],['holdout',Math.max(1,Math.floor(count/4))]]){
  const remaining=[...pools[split]];
  for(let i=0;i<n;i++){
   if(remaining.length<2)break;
   const a=remaining.splice(rand(remaining.length),1)[0];
   // Half uncertain, cross-family comparisons; half random comparisons.
   // Neither the model scores nor the algorithm identity is shown to raters.
   let j=rand(remaining.length);
   if(i%2===0){
    const alternatives=remaining.map((x,k)=>({x,k})).filter(({x})=>x.family!==a.family);
    if(alternatives.length)j=alternatives.reduce((best,item)=>Math.abs(item.x.score-a.score)<Math.abs(best.x.score-a.score)?item:best).k;
   }
   const b=remaining.splice(j,1)[0],left=rand(2)?a.text:b.text,right=left===a.text?b.text:a.text;
   const id=hash(JSON.stringify([seed,split,criterion,left,right]));
   tasks.push({id,group:'comparison-'+id.slice(0,20),split,criterion,left,right});
  }
 }
 if(tasks.filter(t=>t.split==='train').length<2||!tasks.some(t=>t.split==='holdout'))throw Error('Insufficient distinct synthetic sentences for comparison tasks');
 return {schema:'BFL-preference-tasks/0',seed,criterion,requested:count,tasks,warning:'Public synthetic examples only. Choices are subjective; no real mnemonic or secret material.'};
}
