import assert from 'node:assert/strict';
import test from 'node:test';
import {readFileSync} from 'node:fs';
import {fitModels,signs,summarize} from '../experiments/mnemonic/glimmerfable-native-score-stability.mjs';
import {SEEDS,WIDTHS,ASSESSMENT,HEADS,ARMS} from '../experiments/mnemonic/proposal-pool-screening.mjs';

test('sign stability distinguishes ties, reversals and range',()=>{
 const vals=[-.02,-.01,0,1e-13,...Array(9).fill(.01)];
 assert.deepEqual(signs(.01,vals),{original:.01,min:-.02,max:.01,
  mean:vals.reduce((a,b)=>a+b,0)/13,positive:9,negative:2,tied:2,sameSign:9});
 assert.equal(signs(0,Array(13).fill(0)).sameSign,13);
 assert.throws(()=>signs(0,[0]));
});
test('paired comparison retains widths and shared identities',()=>{
 const fitIds=['original',...Array.from({length:13},(_,i)=>'cyclic-'+i)];
 const rows=[],runs=[],paired=[];
 for(const seed of SEEDS){
  const arms=ARMS.map(arm=>({arm,id:arm.goal==='absurd'&&arm.method==='screened'?'s':'r'}));
  runs.push({seed,arms});
  for(const id of ['r','s'])for(const panel of ASSESSMENT)for(const width of WIDTHS)for(let index=0;index<8;index++){
   rows.push({seed,id,panel,width,index,scores:Object.fromEntries(fitIds.map((f,i)=>[f,
    Object.fromEntries(HEADS.map(k=>[k,id==='r'?.5:(i===0?.6:.4)]))]))});
  }
  for(const goal of ['absurd','diligent'])paired.push({seed,goal,delta:Object.fromEntries(ASSESSMENT.map(p=>[p,
   Object.fromEntries(WIDTHS.map(w=>[w,Object.fromEntries(HEADS.map(k=>[k,goal==='absurd'?.1:0]))]))]))});
 }
 const d=summarize({runs,paired},rows,fitIds);
 assert.equal(d.comparisons.length,16);assert.equal(Object.keys(d.byGoalWidth).length,4);
 assert.equal(d.byGoalWidth['absurd:32'].stability.absurd.sameSign,0);
 assert.equal(d.byGoalWidth['absurd:32'].stability.absurd.negative,13);
 assert.equal(d.byGoalWidth['diligent:33'].stability.diligent.tied,13);
 assert.equal(d.comparisons.filter(r=>r.sameId).length,8);
 assert.throws(()=>summarize({runs,paired},rows.slice(1),fitIds));
 paired[0].delta[ASSESSMENT[0]][32].absurd=.2;
 assert.throws(()=>summarize({runs,paired},rows,fitIds),/Frozen paired replay mismatch/);
});
test('subset fits never train on original holdout groups',()=>{
 const dataset=JSON.parse(readFileSync(new URL('../experiments/mnemonic/quality-labels-v0.json',import.meta.url)));
 const models=fitModels(dataset),hold=new Set(dataset.rows.filter(r=>r.split==='holdout').map(r=>r.group));
 assert.equal(models.length,14);assert.equal(models[0].trainGroups.length,13);
 for(const m of models){
  assert.match(m.modelSha256,/^[0-9a-f]{64}$/);
  assert.ok(m.trainGroups.every(g=>!hold.has(g)&&!m.heldGroups.includes(g)));
  if(m.id!=='original')assert.equal(m.trainGroups.length,11);
 }
});
