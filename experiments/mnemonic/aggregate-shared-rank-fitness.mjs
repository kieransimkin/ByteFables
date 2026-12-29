import assert from 'node:assert/strict';
import {readFileSync,readdirSync,writeFileSync} from 'node:fs';
import {join} from 'node:path';
import {createHash} from 'node:crypto';
import {config} from './panel-retention.mjs';
import {DOMAIN,PANELS,WIDTHS,PER_WIDTH,fixtures,sharedTag,summarize,summarizePool} from './shared-rank-fitness.mjs';
const [source,dir,out]=process.argv.slice(2);assert.ok(source&&dir&&out);
const hash=x=>createHash('sha256').update(x).digest('hex'),receipt=JSON.parse(readFileSync(new URL('../../docs/research-paper/panel-retention-results-v1.json',import.meta.url)));
const raw=readFileSync(join(source,'report.json'));assert.equal(hash(raw),receipt.source.reportSha256);
const report=JSON.parse(raw),rows=[],files={},baseline=new Map(),fixtureSha256=Object.fromEntries(PANELS.map(p=>[p,hash(JSON.stringify(fixtures(p,hash)))])),tagSha256=Object.fromEntries(PANELS.map(p=>[p,hash(JSON.stringify(fixtures(p,hash).map(x=>sharedTag(x,hash))))]));
for(const seed of config().seeds){
 const run=report.runs.find(r=>r.seed===seed),b=readFileSync(join(source,'proposals-'+seed+'.json'));assert.equal(hash(b),run.lockSha256);
 const lock=JSON.parse(b),expected=new Map();for(const p of lock.pool.filter(p=>p.status==='qualified'))if(!expected.has(p.id))expected.set(p.id,p);
 const name='seed-'+seed+'.json',bytes=readFileSync(join(dir,name)),s=JSON.parse(bytes);files[name]=hash(bytes);
 assert.equal(s.seed,seed);assert.equal(s.schema,DOMAIN);assert.equal(s.sourceReportSha256,receipt.source.reportSha256);assert.equal(s.referenceId,report.source.referenceId);assert.deepEqual(s.fixtureSha256,fixtureSha256);assert.deepEqual(s.tagSha256,tagSha256);
 assert.deepEqual(s.candidates.map(c=>c.id),[...expected.keys()]);
 for(const c of s.candidates){
  assert.equal(c.localGain,expected.get(c.id).localGain);assert.deepEqual(Object.keys(c.panels),PANELS);
  for(const p of PANELS){
   assert.equal(c.panels[p].length,2*PER_WIDTH);
   for(const [i,r] of c.panels[p].entries()){
    assert.equal(r.width,WIDTHS[Math.floor(i/PER_WIDTH)]);assert.equal(r.index,i%PER_WIDTH);
    for(const k of ['nativeReferenceSha256','nativeCandidateSha256','sharedReferenceSha256','sharedCandidateSha256'])assert.match(r[k],/^[a-f0-9]{64}$/);
    for(const mode of ['native','shared'])assert.equal(r[mode+'Distance']===0,r[mode+'ReferenceSha256']===r[mode+'CandidateSha256']);
    const key=p+':'+i,base=[r.nativeReference,r.sharedReference,r.nativeReferenceSha256,r.sharedReferenceSha256];
    if(baseline.has(key))assert.deepEqual(base,baseline.get(key));else baseline.set(key,base);
   }
  }
  const byPanel=Object.fromEntries(PANELS.map(p=>[p,Object.fromEntries(WIDTHS.map(w=>[w,summarize(c.panels[p].filter(r=>r.width===w))]))]));assert.deepEqual(byPanel,c.byPanel);
  rows.push({seed,id:c.id,localGain:c.localGain,byPanel});
 }
}
assert.equal(rows.length,127);assert.equal(baseline.size,128);assert.deepEqual(readdirSync(dir).sort(),Object.keys(files).sort());
const result={schema:DOMAIN,sourceReportSha256:receipt.source.reportSha256,fixtureSha256,tagSha256,files,counts:{candidates:127,uniqueFixtures:128,candidatePayloadPairs:127*128},byWidth:summarizePool(rows),rows,limitations:'Shared tags sample a synthetic rank distribution, not necessarily the exact native checksum distribution. Cross-probe texts are not valid mnemonics. Fixed pool and common fixtures, descriptive correlations and variances; no selection or promotion.'};
writeFileSync(out,JSON.stringify(result,null,2)+'\n',{flag:'wx'});console.log(JSON.stringify({counts:result.counts,byWidth:result.byWidth},null,2));
