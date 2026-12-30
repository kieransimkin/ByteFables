import assert from 'node:assert/strict';
import {readFileSync,readdirSync,writeFileSync} from 'node:fs';
import {join} from 'node:path';
import {createHash} from 'node:crypto';
import {canonicalJSON} from './functional-ir.mjs';
import {widthSummary} from './coordinated-story-selection.mjs';
import {randomSource} from './evolve-functional.mjs';
import {verifyPlannedExposure} from './verify-exposure-budget-receipts.mjs';
import {DOMAIN,SEEDS,ARMS,STRENGTH,POOL,DEV,ASSESS,fixtures,select,decisionInputs,coherenceSummary,summarize} from './exposure-coherence-guard.mjs';
const [root,out]=process.argv.slice(2);assert.ok(root&&out);
const hash=x=>createHash('sha256').update(x).digest('hex'),rows=[],files={};
const ledger=JSON.parse(readFileSync(new URL('../../docs/research-paper/coordinated-exchange-planning-v1.json',import.meta.url)));
const qualification=JSON.parse(readFileSync(new URL('../../docs/research-paper/native-payload-block-qualification-results-v1.json',import.meta.url)));
const ref=ledger.referenceId,top=ledger.strengths['256'].topEight;assert.equal(top.length,8);
assert.equal(qualification.models.find(m=>m.mode==='payload-block-spread').id,ref);
assert.deepEqual(readdirSync(root).sort(),SEEDS.map(s=>'seed-'+s).sort());
for(const seed of SEEDS){
 const dir=join(root,'seed-'+seed),read=name=>{const b=readFileSync(join(dir,name));files['seed-'+seed+'/'+name]=hash(b);return JSON.parse(b);};
 const r=read('report.json'),l=read('lock.json'),row=r.row;
 assert.equal(r.schema,DOMAIN);assert.equal(l.schema,DOMAIN);assert.equal(l.seed,seed);assert.equal(row.seed,seed);assert.equal(r.referenceId,ref);assert.equal(l.referenceId,ref);
 assert.equal(row.lockSha256,files['seed-'+seed+'/lock.json']);
 assert.deepEqual(l.pair,top[0].edges);assert.equal(l.strength,STRENGTH);
 assert.deepEqual(l.pool.map(p=>p.index),[0,1,2,3]);assert.equal(l.pool.length,POOL);
 for(const [split,n] of [['development',DEV],['assessment',ASSESS]])assert.equal(l[split+'FixtureSha256'],hash(JSON.stringify(fixtures(seed,split,n,hash))));
 const expected=new Set(['report.json','lock.json']);
 for(let i=0;i<POOL;i+=2)verifyPlannedExposure({exposure:l.exposure,pool:l.pool.slice(i,i+2)},top[0],qualification);
 const devReference=new Map();
 for(const p of l.pool){
  assert.equal(p.edits.length,2*STRENGTH);
  assert.deepEqual([...new Set(p.edits.map(e=>JSON.stringify([e.sentence,e.node,e.index])))],top[0].edges.map(e=>JSON.stringify(e)));
  if(p.status==='qualified'){
   const name=p.id+'.genome.json';if(!expected.has(name)){const g=read(name);assert.equal(hash(canonicalJSON(g)),p.id);expected.add(name);}
   assert.deepEqual(p.development.byWidth,coherenceSummary(p.development.obs,DEV,devReference));
  }else{assert.equal(p.status,'rejected');assert.ok(!Object.hasOwn(p,'development'));}
 }
 assert.deepEqual(select(decisionInputs(l.pool),l.anchor),{choices:l.choices,budgets:l.budgets});assert.deepEqual(row.choices,l.choices);assert.deepEqual(row.budgets,l.budgets);
 for(const arm of ARMS){
  const a=row.attempts[arm],choice=l.choices[arm];assert.deepEqual(a.choice,choice);
  if(choice===null){assert.equal(a.status,'missing');continue;}
  assert.deepEqual(a.byWidth,widthSummary(a.obs,ASSESS));
  if(choice===-1){
   assert.equal(a.id,ref);assert.equal(a.status,'retained');assert.deepEqual(a.exposure,[0,0]);
   for(const w of [32,33])assert.ok(Object.values(a.byWidth[w]).every(v=>v===0));
  }else{
   assert.equal(l.pool[choice].status,'qualified');assert.equal(a.status,'qualified');assert.equal(a.id,l.pool[choice].id);assert.deepEqual(a.exposure,l.exposure);
  }
 }
 assert.deepEqual(readdirSync(dir).sort(),[...expected].sort());assert.deepEqual(r.summary,summarize([row]));rows.push(row);
}
const result={schema:DOMAIN,referenceId:ref,seeds:SEEDS,arms:ARMS,files,rows,summary:summarize(rows),limitations:'Exposure-first fixed edge and strength; nonnegative development coherence is not held-out guarantee. Logical score counts, not runtime. Recorded aggregation, not independent scorer replay or human recall.'};
writeFileSync(out,JSON.stringify(result,null,2)+'\n',{flag:'wx'});console.log(JSON.stringify(result.summary,null,2));
