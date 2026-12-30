import test from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {ARMS,SEEDS,COUNTS,WIDTHS,DEVELOPMENT,fixtures,shortlist,decide} from '../experiments/mnemonic/proposal-pool-screening.mjs';
import {SEEDS as priorSeeds,COUNTS as priorCounts,fixtures as priorFixtures} from '../experiments/mnemonic/objective-aggregation.mjs';
const row=(id,c,a,d,status='screened')=>({id,status,development:Object.fromEntries(DEVELOPMENT.map(p=>[p,Object.fromEntries(WIDTHS.map(w=>[w,{coherent:c,absurd:a,diligent:d}]))]))});
const ref=row('ref',.5,.5,.5,'qualified');
const pool=()=>[row('random',.5,.51,.51),row('absurd',.49,.6,.48),row('diligent',.49,.49,.6),
 row('bad',.46,.9,.9),...Array.from({length:12},()=>row('random',.5,.51,.51))];
test('random identity is unchanged; screened selects separate objectives',()=>{
 const rows=pool();
 assert.equal(ARMS.length,4);
 assert.equal(shortlist(rows,0,ref,'absurd','random').id,'random');
 assert.equal(shortlist(rows,0,ref,'absurd','screened').id,'absurd');
 assert.equal(shortlist(rows,0,ref,'diligent','screened').id,'diligent');
});
test('rejected screen and floor failures cannot win',()=>{
 const rows=Array.from({length:16},()=>row('bad',.45,.9,.9));
 rows[2]={id:'reject',status:'screen-rejected'};
 assert.equal(shortlist(rows,2,ref,'absurd','random').id,'reject');
 assert.equal(shortlist(rows,2,ref,'absurd','screened').id,'ref');
 assert.equal(decide(rows[2],ref,'absurd',()=>{throw Error('unexpected gate');}).selectedId,'ref');
 assert.equal(decide(ref,ref,'absurd',()=>{throw Error('unexpected gate');}).gate,'not-needed');
});
test('single full gate per choice and no unqualified winner',()=>{
 let calls=0;
 const c=shortlist(pool(),0,ref,'absurd','screened');
 let d=decide(c,ref,'absurd',()=>{calls++;return {status:'rejected',reason:'test'};});
 assert.equal(calls,1);assert.equal(d.selectedId,'ref');assert.equal(d.gate,'rejected');
 d=decide(c,ref,'absurd',()=>{calls++;return {status:'qualified',certificate:{},validation:{}};});
 assert.equal(calls,2);assert.equal(d.selectedId,c.id);
 assert.equal(decide(pool()[3],ref,'absurd',()=>({status:'qualified'})).selectedId,'ref');
});
test('stable reference fallback for ties, duplicate samples do not change choice',()=>{
 const rows=Array.from({length:16},()=>row('tie',.5,.5,.5));
 assert.equal(shortlist(rows,8,ref,'diligent','screened').id,'ref');
 assert.equal(shortlist(rows,8,ref,'diligent','random').id,'tie');
});
test('new public fixture domain is disjoint from factorial pilot',()=>{
 const hash=s=>createHash('sha256').update(s).digest('hex');
 const prior=new Set(priorSeeds.flatMap(s=>Object.keys(priorCounts).flatMap(p=>priorFixtures(s,p,hash))));
 const xs=SEEDS.flatMap(s=>Object.keys(COUNTS).flatMap(p=>fixtures(s,p,hash)));
 assert.equal(xs.length,104);assert.equal(new Set(xs).size,104);assert.ok(xs.every(x=>!prior.has(x)));
});
