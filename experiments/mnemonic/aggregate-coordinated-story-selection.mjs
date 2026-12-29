import assert from 'node:assert/strict';
import {readFileSync,readdirSync,writeFileSync} from 'node:fs';
import {join} from 'node:path';
import {createHash} from 'node:crypto';
import {DOMAIN,SEEDS,STRENGTHS,ARMS,WIDTHS,DEV,ASSESS,fixtures,select,widthSummary,summarize} from './coordinated-story-selection.mjs';
const [root,out]=process.argv.slice(2);assert.ok(root&&out);
const hash=x=>createHash('sha256').update(x).digest('hex'),rows=[],files={};let ref=null;
assert.deepEqual(readdirSync(root).sort(),SEEDS.map(s=>'seed-'+s).sort());
for(const seed of SEEDS){
 const dir=join(root,'seed-'+seed),read=name=>{const b=readFileSync(join(dir,name));files['seed-'+seed+'/'+name]=hash(b);return JSON.parse(b);};
 const r=read('report.json'),locks=read('lock.json');
 assert.equal(r.schema,DOMAIN);assert.equal(r.seed,seed);if(ref===null)ref=r.referenceId;assert.equal(r.referenceId,ref);
 assert.equal(r.lockSha256,files['seed-'+seed+'/lock.json']);assert.deepEqual(r.rows.map(x=>x.strength),STRENGTHS);assert.deepEqual(locks.map(x=>x.strength),STRENGTHS);
 const expected=new Set(['report.json','lock.json']);
 for(const [i,lock] of locks.entries()){
  const row=r.rows[i];assert.equal(lock.seed,seed);assert.equal(row.seed,seed);assert.equal(row.lockSha256,r.lockSha256);assert.equal(row.status,lock.status);
  if(lock.status==='unavailable')continue;
  for(const [split,n] of [['development',DEV],['assessment',ASSESS]])assert.equal(lock[split+'FixtureSha256'],hash(JSON.stringify(fixtures(seed,split,n,hash))));
  const inputs=lock.pool.map(p=>{
   if(p.status==='qualified'){const name=p.id+'.genome.json';if(!expected.has(name)){read(name);expected.add(name);}assert.deepEqual(p.development.byWidth,widthSummary(p.development.obs,DEV));}
   return {index:p.index,localGain:p.localGain,status:p.status,...(p.status==='qualified'?{native:WIDTHS.map(w=>p.development.byWidth[w].nativeDelta),shared:WIDTHS.map(w=>p.development.byWidth[w].sharedDelta)}:{})};
  });
  assert.deepEqual(select(inputs,lock.anchor),lock.choices);assert.deepEqual(row.choices,lock.choices);
  for(const arm of ARMS){
   const a=row.attempts[arm],index=lock.choices[arm];assert.equal(a.index,index);
   if(index===null){assert.equal(a.status,'missing');continue;}
   assert.equal(a.id,index===-1?ref:lock.pool[index].id);assert.equal(a.status,index===-1?'retained':'qualified');assert.deepEqual(a.byWidth,widthSummary(a.obs,ASSESS));
   if(index===-1)for(const w of WIDTHS)assert.ok(Object.values(a.byWidth[w]).every(v=>v===0));
  }
 }
 assert.deepEqual(readdirSync(dir).sort(),[...expected].sort());assert.deepEqual(r.summary,summarize(r.rows));rows.push(...r.rows);
}
const report={schema:DOMAIN,referenceId:ref,seeds:SEEDS,strengths:STRENGTHS,arms:ARMS,files,rows,summary:summarize(rows),limitations:'Fixed common proposal pools and development-only choices; deterministic synthetic panels; no human memorability or automatic promotion.'};
writeFileSync(out,JSON.stringify(report,null,2)+'\n',{flag:'wx'});console.log(JSON.stringify(report.summary,null,2));
