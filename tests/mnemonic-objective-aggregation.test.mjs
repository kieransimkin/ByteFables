import test from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {SEEDS,ARMS,COUNTS,WIDTHS,DEVELOPMENT,ASSESSMENT,METRICS,fixtures,objective,choose,evolve,summarize} from '../experiments/mnemonic/objective-aggregation.mjs';
import {SEEDS as oldSeeds,COUNTS as oldCounts,fixtures as oldFixtures} from '../experiments/mnemonic/objective-evolution.mjs';
const arm=id=>ARMS.find(a=>a.id===id);
const row=(id,c,a,d)=>({id,status:'qualified',development:Object.fromEntries(DEVELOPMENT.map((p,i)=>[p,Object.fromEntries(WIDTHS.map((w,j)=>[w,{coherent:c[i*2+j],absurd:a[i*2+j],diligent:d[i*2+j]}]))]))});
const constant=x=>Array(4).fill(x);
const ref=row('ref',constant(.5),constant(.5),constant(.5));
test('complete factorial design and independent factors',()=>{
 assert.equal(ARMS.length,8);
 const uneven=row('uneven',constant(.49),[.49,.53,.54,.54],constant(.5));
 assert.equal(choose([ref,uneven],ref,arm('absurd-strict-mean')).id,'ref');
 assert.equal(choose([ref,uneven],ref,arm('absurd-bounded-worst')).id,'ref');
 assert.equal(choose([ref,uneven],ref,arm('absurd-bounded-mean')).id,'uneven');
 assert.equal(choose([ref,uneven],ref,arm('diligent-bounded-mean')).id,'ref');
});
test('bound every stratum and preserve deterministic reference fallback',()=>{
 const coherenceFailure=row('c',[.6,.6,.6,.47],constant(.7),constant(.7));
 const targetFailure=row('t',constant(.6),[.47,.7,.7,.7],constant(.7));
 const tie=row('tie',constant(.5),constant(.5),constant(.5));
 const a=arm('absurd-bounded-mean');
 assert.equal(objective(coherenceFailure,ref,a).eligible,false);
 assert.equal(objective(targetFailure,ref,a).eligible,false);
 assert.equal(choose([ref,coherenceFailure,targetFailure,tie],ref,a).id,'ref');
});
test('worst and mean rank different feasible tradeoffs',()=>{
 const steady=row('steady',constant(.5),constant(.51),constant(.5));
 const varied=row('varied',constant(.5),[.50,.60,.60,.60],constant(.5));
 assert.equal(choose([ref,steady,varied],ref,arm('absurd-strict-worst')).id,'steady');
 assert.equal(choose([ref,steady,varied],ref,arm('absurd-strict-mean')).id,'varied');
});
test('matched budget, next parent, rejected proposals',()=>{
 for(const a of ARMS){
  const result=evolve({arm:a,reference:ref,
   propose(parent,generation,slot){return {receipt:{parent:parent.id},generation,slot};},
   evaluate(p){return p.slot?{id:'rejected',status:'rejected'}:row('g'+p.generation,constant(.5),constant(.5+p.generation*.01),constant(.5+p.generation*.01));}});
  assert.equal(result.history.flatMap(h=>h.attempts).length,4);
  assert.equal(result.history[1].parentId,'g1');
  assert.equal(result.final.id,'g2');
 }
});
test('new fixture domain disjoint from entire previous pilot',()=>{
 const hash=s=>createHash('sha256').update(s).digest('hex');
 const old=new Set(oldSeeds.flatMap(s=>Object.keys(oldCounts).flatMap(p=>oldFixtures(s,p,hash))));
 const xs=SEEDS.flatMap(s=>Object.keys(COUNTS).flatMap(p=>fixtures(s,p,hash)));
 assert.equal(xs.length,104);assert.equal(new Set(xs).size,104);assert.ok(xs.every(x=>!old.has(x)));
});
test('paired summary keeps each width and same-identity outcomes',()=>{
 const runs=SEEDS.map(seed=>({seed,arms:ARMS.map(a=>({arm:a,id:a.aggregation,
 referenceRetained:a.aggregation==='worst',delta:Object.fromEntries(ASSESSMENT.map(p=>[p,Object.fromEntries(WIDTHS.map(w=>[w,Object.fromEntries(METRICS.map(k=>[k,a.aggregation==='mean'?.01:0]))]))]))}))}));
 const s=summarize(runs);
 assert.equal(Object.keys(s.byArm).length,8);assert.equal(Object.keys(s.contrasts).length,8);
 assert.equal(s.byArm['absurd-strict-worst'].referenceRetentions,2);
 assert.equal(s.contrasts['absurd-strict-mean-minus-absurd-strict-worst'].meanByWidth[32].absurd,.01);
 assert.equal(s.contrasts['absurd-bounded-mean-minus-absurd-strict-mean'].pairs[0].sameId,true);
});
