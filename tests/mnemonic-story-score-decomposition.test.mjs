import test from 'node:test';
import assert from 'node:assert/strict';
import {components,decompose,summarize} from '../experiments/mnemonic/glimmerfable-story-score-decomposition.mjs';
import {HEADS,SEEDS,ASSESSMENT,WIDTHS,ARMS} from '../experiments/mnemonic/proposal-pool-screening.mjs';
const approx=(a,b)=>assert.ok(Math.abs(a-b)<1e-12);
const obj=x=>Object.fromEntries(HEADS.map(k=>[k,x]));
function quality(raw,d=0,o=0,b=0){
 const f=(1-d)*(1-o)*(1-.5*b);
 return {...obj(raw*f),rawScores:obj(raw),storyQualityFactor:f,duplicateSentenceFraction:d,
  oneWordFraction:o,repeatedBigramFraction:b,sentences:4};
}
test('component validation preserves exact product and rejects tampering',()=>{
 const q=quality(.8,.25,0,.2),c=components(q);
 approx(c.factor,.675);approx(c.final.coherent,.54);
 assert.throws(()=>components({...q,storyQualityFactor:.8}),/Story factor mismatch/);
 assert.throws(()=>components({...q,coherent:.7}),/Story product mismatch/);
 assert.throws(()=>components({...q,oneWordFraction:-1}));
});
test('symmetric decomposition reconciles opposing learned and penalty changes',()=>{
 const a=components(quality(.8)),b=components(quality(.9,.25));
 const d=decompose(a,b,'coherent');
 approx(d.rawDelta,.1);approx(d.factorDelta,-.25);approx(d.finalDelta,-.125);
 approx(d.rawContribution,.0875);approx(d.factorContribution,-.2125);
 const reversed=decompose(b,a,'coherent');
 for(const k of Object.keys(d))approx(reversed[k],-d[k]);
 assert.ok(Object.values(decompose(a,a,'coherent')).every(v=>v===0));
});
test('paired aggregation keeps every width and same-identity control',()=>{
 const rows=[],runs=[],paired=[];
 for(const seed of SEEDS){
  runs.push({seed,arms:ARMS.map(arm=>({arm,id:arm.goal==='absurd'&&arm.method==='screened'?'s':'r'}))});
  for(const id of ['r','s'])for(const panel of ASSESSMENT)for(const width of WIDTHS)for(let index=0;index<8;index++){
   rows.push({seed,id,panel,width,index,storySha256:id+index,...components(id==='r'?quality(.8):quality(.9,.25))});
  }
  for(const goal of ['absurd','diligent'])paired.push({seed,goal,delta:Object.fromEntries(ASSESSMENT.map(p=>[p,
   Object.fromEntries(WIDTHS.map(w=>[w,obj(goal==='absurd'?-.125:0)]))]))});
 }
 const d=summarize({runs,paired},rows);
 assert.equal(d.observations.length,128);assert.equal(d.comparisons.length,16);
 for(const w of WIDTHS){
  const a=d.byGoalWidth['absurd:'+w].heads.absurd;
  assert.equal(a.n,32);assert.equal(a.oppositeSignChanges,32);assert.equal(a.aggregateSignChanged,true);
  approx(a.finalDelta,-.125);
  const b=d.byGoalWidth['diligent:'+w].heads.diligent;
  assert.equal(b.n,32);assert.equal(b.rawFinalSignChanges,0);assert.equal(b.finalDelta,0);
 }
 assert.throws(()=>summarize({runs,paired},[...rows,rows[0]]),/Duplicate/);
 assert.throws(()=>summarize({runs,paired},rows.slice(1)),/Missing/);
 paired[0].delta[ASSESSMENT[0]][32].absurd=.2;
 assert.throws(()=>summarize({runs,paired},rows),/Frozen paired replay mismatch/);
});
