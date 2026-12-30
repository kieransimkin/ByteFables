import assert from 'node:assert/strict';
import {readFileSync,readdirSync,writeFileSync} from 'node:fs';
import {join} from 'node:path';
import {createHash} from 'node:crypto';
import {canonicalJSON} from './functional-ir.mjs';
import {widthSummary} from './coordinated-story-selection.mjs';
import {DOMAIN,SEEDS,ARMS,DEV,ASSESS,fixtures,select,decisionInputs,summarize} from './hierarchical-coordinated-selection.mjs';
const [root,out]=process.argv.slice(2);assert.ok(root&&out);
const hash=x=>createHash('sha256').update(x).digest('hex'),rows=[],files={};
const ledger=JSON.parse(readFileSync(new URL('../../docs/research-paper/coordinated-exchange-planning-v1.json',import.meta.url)));
const ref=ledger.referenceId,eligible=ledger.strengths['256'].topEight.map(x=>JSON.stringify(x.edges));
assert.deepEqual(readdirSync(root).sort(),SEEDS.map(s=>'seed-'+s).sort());
for(const seed of SEEDS){
 const dir=join(root,'seed-'+seed),read=name=>{const b=readFileSync(join(dir,name));files['seed-'+seed+'/'+name]=hash(b);return JSON.parse(b);};
 const r=read('report.json'),l=read('lock.json'),row=r.row;
 assert.equal(r.schema,DOMAIN);assert.equal(l.schema,DOMAIN);assert.equal(l.seed,seed);assert.equal(row.seed,seed);assert.equal(r.referenceId,ref);assert.equal(l.referenceId,ref);
 assert.equal(row.lockSha256,files['seed-'+seed+'/lock.json']);
 assert.equal(l.edges.length,4);assert.equal(new Set(l.edges.map(x=>JSON.stringify(x))).size,4);assert.ok(l.edges.every(x=>eligible.includes(JSON.stringify(x))));
 for(const [split,n] of [['development',DEV],['assessment',ASSESS]])assert.equal(l[split+'FixtureSha256'],hash(JSON.stringify(fixtures(seed,split,n,hash))));
 const expected=new Set(['report.json','lock.json']);
 for(const cell of l.cells){
  assert.deepEqual(cell.pool[0].exposure,cell.pool[1].exposure);
  assert.deepEqual(cell.exposure,cell.pool[0].exposure.map(x=>x.fullRankExposure));
  for(const p of cell.pool){
   assert.equal(p.edits.length,2*cell.strength);
   const edgeKeys=[...new Set(p.edits.map(e=>JSON.stringify([e.sentence,e.node,e.index])))];
   assert.deepEqual(edgeKeys,l.edges[cell.edge].map(e=>JSON.stringify(e)));
   if(p.status==='qualified'){
    const name=p.id+'.genome.json';if(!expected.has(name)){const g=read(name);assert.equal(hash(canonicalJSON(g)),p.id);expected.add(name);}
    assert.deepEqual(p.development.byWidth,widthSummary(p.development.obs,DEV));
   }
  }
 }
 assert.deepEqual(select(decisionInputs(l.cells)),l.choices);assert.deepEqual(row.choices,l.choices);
 for(const arm of ARMS){
  const a=row.attempts[arm],choice=l.choices[arm];assert.deepEqual(a.choice,choice);
  if(choice===null){assert.equal(a.status,'missing');continue;}
  assert.deepEqual(a.byWidth,widthSummary(a.obs,ASSESS));
  if(choice==='reference'){
   assert.equal(a.id,ref);assert.equal(a.status,'retained');assert.deepEqual(a.exposure,[0,0]);
   for(const w of [32,33])assert.ok(Object.values(a.byWidth[w]).every(v=>v===0));
  }else{
   const c=l.cells.find(c=>c.edge===choice.edge&&c.strength===choice.strength);
   assert.equal(c.pool[choice.batch].status,'qualified');assert.equal(a.status,'qualified');assert.equal(a.id,c.pool[choice.batch].id);assert.deepEqual(a.exposure,c.exposure);
  }
 }
 assert.deepEqual(readdirSync(dir).sort(),[...expected].sort());assert.deepEqual(r.summary,summarize([row]));rows.push(row);
}
const result={schema:DOMAIN,referenceId:ref,seeds:SEEDS,arms:ARMS,files,rows,summary:summarize(rows),limitations:'Locked hierarchical policy comparison with within-cell matched exposure; across-cell exposure varies. Recorded aggregation, not independent scoring replay or human recall.'};
writeFileSync(out,JSON.stringify(result,null,2)+'\n',{flag:'wx'});console.log(JSON.stringify(result.summary,null,2));
