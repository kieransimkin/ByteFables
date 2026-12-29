import assert from 'node:assert/strict';
import {readFileSync,readdirSync,writeFileSync} from 'node:fs';
import {join} from 'node:path';
import {createHash} from 'node:crypto';
import {config} from './panel-retention.mjs';
import {DOMAIN,PANELS,WIDTHS,PER_WIDTH,fixtures,summarizeRows,summarizeCandidates} from './semantic-context-decomposition.mjs';
const [source,dir,out]=process.argv.slice(2);assert.ok(source&&dir&&out);
const hash=x=>createHash('sha256').update(x).digest('hex'),receipt=JSON.parse(readFileSync(new URL('../../docs/research-paper/panel-retention-results-v1.json',import.meta.url)));
const raw=readFileSync(join(source,'report.json'));assert.equal(hash(raw),receipt.source.reportSha256);
const report=JSON.parse(raw),rows=[],files={},baseline=new Map(),fixtureSha256=Object.fromEntries(PANELS.map(p=>[p,hash(JSON.stringify(fixtures(p,hash)))]));
for(const seed of config().seeds){
 const run=report.runs.find(r=>r.seed===seed),b=readFileSync(join(source,'proposals-'+seed+'.json'));assert.equal(hash(b),run.lockSha256);
 const lock=JSON.parse(b),expected=new Map();for(const p of lock.pool.filter(p=>p.status==='qualified'))if(!expected.has(p.id))expected.set(p.id,p);
 const name='seed-'+seed+'.json',bytes=readFileSync(join(dir,name)),s=JSON.parse(bytes);files[name]=hash(bytes);
 assert.equal(s.seed,seed);assert.equal(s.schema,DOMAIN);assert.equal(s.sourceReportSha256,receipt.source.reportSha256);assert.equal(s.referenceId,report.source.referenceId);assert.deepEqual(s.fixtureSha256,fixtureSha256);
 assert.deepEqual(s.candidates.map(c=>c.id),[...expected.keys()]);
 for(const c of s.candidates){
  assert.equal(c.localGain,expected.get(c.id).localGain);assert.deepEqual(Object.keys(c.panels),PANELS);
  for(const p of PANELS){
   assert.equal(c.panels[p].length,2*PER_WIDTH);
   for(const [i,r] of c.panels[p].entries()){
    assert.equal(r.width,WIDTHS[Math.floor(i/PER_WIDTH)]);assert.equal(r.index,i%PER_WIDTH);
    for(const k of ['referenceStorySha256','candidateStorySha256'])assert.match(r[k],/^[a-f0-9]{64}$/);
    assert.equal(r.sameText,r.referenceStorySha256===r.candidateStorySha256);
    const key=p+':'+i,base={sha:r.referenceStorySha256,score:r.rr,coherence:r.coherenceReference};
    if(baseline.has(key))assert.deepEqual(base,baseline.get(key));else baseline.set(key,base);
   }
  }
  const byWidth=Object.fromEntries(WIDTHS.map(w=>[w,summarizeRows(PANELS.flatMap(p=>c.panels[p].filter(r=>r.width===w)))]));assert.deepEqual(byWidth,c.byWidth);
  rows.push({seed,id:c.id,localGain:c.localGain,byWidth});
 }
}
assert.equal(rows.length,127);assert.equal(baseline.size,64);assert.deepEqual(readdirSync(dir).sort(),Object.keys(files).sort());
const result={schema:DOMAIN,sourceReportSha256:receipt.source.reportSha256,fixtureSha256,files,counts:{candidates:127,uniqueFixtures:64,candidateStoryPairs:127*64},byWidth:summarizeCandidates(rows),rows,limitations:'Descriptive cross-scoring of fixed candidates; common-support decomposition conditional on both grammars accepting both texts, not a causal or human-memory result. Native deltas include all pairs. No promotion.'};
writeFileSync(out,JSON.stringify(result,null,2)+'\n',{flag:'wx'});console.log(JSON.stringify({counts:result.counts,byWidth:result.byWidth},null,2));
