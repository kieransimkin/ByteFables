// Prospective full-pool diagnostic. No selector or optimiser consumes these outcomes.
import assert from 'node:assert/strict';
import {correlation,collectRows} from './panel-transfer-diagnostic.mjs';
import {config as oldConfig} from './panel-retention.mjs';
export const PANELS=Object.freeze(['fresh-a','fresh-b']);
export const WIDTHS=Object.freeze([32,33]);
export const GOALS=Object.freeze(['coherent','recallDistinctiveness','semanticDistinctiveness']);
export const PER_WIDTH=32;
export const DOMAIN='BFL-full-pool-transfer/1';
export function fixtures(panel,hash){
 assert.ok(PANELS.includes(panel));
 return WIDTHS.flatMap(w=>Array.from({length:PER_WIDTH},(_,i)=>{
  const k=DOMAIN+':'+panel+':'+w+':'+i;
  return (hash(k)+hash(k+':extra')).slice(0,2*w);
 }));
}
const mean=xs=>{assert.ok(xs.length);return xs.reduce((a,b)=>a+b,0)/xs.length;};
const unit=x=>Number.isFinite(x)&&x>=0&&x<=1;
const pos=xs=>xs.every(x=>x>0);
export function validatePanel(rows){
 assert.equal(rows.length,2*PER_WIDTH);
 for(const [i,r] of rows.entries()){
  assert.equal(r.width,WIDTHS[Math.floor(i/PER_WIDTH)]);assert.equal(r.index,i%PER_WIDTH);
  assert.deepEqual(Object.keys(r.scores),GOALS);assert.ok(Object.values(r.scores).every(unit));
  assert.match(r.storySha256,/^[a-f0-9]{64}$/);
 }
}
export function panelStats(base,rows,w){
 validatePanel(base);validatePanel(rows);assert.ok(WIDTHS.includes(w));
 const diffs=rows.filter(r=>r.width===w).map(r=>{
  const b=base[WIDTHS.indexOf(w)*PER_WIDTH+r.index];
  return Object.fromEntries(GOALS.map(k=>[k,r.scores[k]-b.scores[k]]));
 });
 const delta=Object.fromEntries(GOALS.map(k=>[k,mean(diffs.map(d=>d[k]))]));
 const semantic=diffs.map(d=>d.semanticDistinctiveness),variance=semantic.reduce((s,x)=>s+(x-delta.semanticDistinctiveness)**2,0)/(semantic.length-1);
 return {delta,semanticPairedSampleVariance:variance,semanticPairedStandardError:Math.sqrt(variance/semantic.length),semanticPositive:semantic.filter(x=>x>0).length,semanticNegative:semantic.filter(x=>x<0).length};
}
export function aggregate(report,locks,shards,hash){
 const {full,selected}=collectRows(report.runs,locks),selectedIds=new Set(selected.map(r=>r.seed+':'+r.id));
 assert.deepEqual(shards.map(s=>s.seed),oldConfig().seeds);
 assert.equal(full.length,127);assert.equal(selected.length,19);
 const baseline=shards[0].baseline,rows=[];
 for(const s of shards){
  assert.equal(s.schema,DOMAIN);assert.equal(s.sourceReportSha256,shards[0].sourceReportSha256);
  assert.equal(s.referenceId,report.source.referenceId);assert.deepEqual(s.baseline,baseline);
  assert.deepEqual(s.fixtureSha256,Object.fromEntries(PANELS.map(p=>[p,hash(JSON.stringify(fixtures(p,hash)))])));
  const expected=full.filter(r=>r.seed===s.seed);
  assert.deepEqual(s.candidates.map(c=>c.id),expected.map(r=>r.id));
  for(const [i,c] of s.candidates.entries()){
   assert.deepEqual(Object.keys(c.panels),PANELS);
   const d=expected[i],fresh=PANELS.map(p=>WIDTHS.map(w=>panelStats(baseline[p],c.panels[p],w)));
   rows.push({...d,previouslyAssessed:selectedIds.has(d.seed+':'+d.id),fresh});
  }
 }
 assert.equal(rows.length,127);
 function metric(rs,i){
  const local=rs.map(r=>r.local),a=rs.map(r=>r.a[i]),b=rs.map(r=>r.b[i]),dev=a.map((x,j)=>(x+b[j])/2);
  const fa=rs.map(r=>r.fresh[0][i].delta.semanticDistinctiveness),fb=rs.map(r=>r.fresh[1][i].delta.semanticDistinctiveness),fresh=fa.map((x,j)=>(x+fb[j])/2);
  const center=xs=>xs.map((x,j)=>x-mean(xs.filter((_,k)=>rs[k].seed===rs[j].seed)));
  return {n:rs.length,localFreshCorrelation:correlation(local,fresh),pooledDevelopmentFreshCorrelation:correlation(dev,fresh),worstDevelopmentFreshCorrelation:correlation(a.map((x,j)=>Math.min(x,b[j])),fresh),withinSeedDevelopmentFreshCorrelation:correlation(center(dev),center(fresh)),freshPanelCorrelation:correlation(fa,fb),freshPanelSignAgreement:fa.filter((x,j)=>Math.sign(x)===Math.sign(fb[j])).length,freshPanelMeanAbsoluteGap:mean(fa.map((x,j)=>Math.abs(x-fb[j]))),developmentMean:mean(dev),freshMean:mean(fresh),freshPositive:fresh.filter(x=>x>0).length,meanPairedSampleVariance:mean(rs.flatMap(r=>r.fresh.map(p=>p[i].semanticPairedSampleVariance))),meanPairedStandardError:mean(rs.flatMap(r=>r.fresh.map(p=>p[i].semanticPairedStandardError)))};
 }
 const groups={all:rows,previouslyAssessed:rows.filter(r=>r.previouslyAssessed),previouslyUnassessed:rows.filter(r=>!r.previouslyAssessed)};
 return {schema:DOMAIN,sourceReportSha256:shards[0].sourceReportSha256,fixtureSha256:shards[0].fixtureSha256,counts:{seeds:8,candidates:rows.length,previouslyAssessed:groups.previouslyAssessed.length,previouslyUnassessed:groups.previouslyUnassessed.length,candidateObservations:rows.length*PANELS.length*WIDTHS.length*PER_WIDTH,uniqueFixtures:PANELS.length*WIDTHS.length*PER_WIDTH,referenceObservations:PANELS.length*WIDTHS.length*PER_WIDTH,allFourDevelopmentPositive:rows.filter(r=>pos([...r.a,...r.b])).length,allFourFreshPositive:rows.filter(r=>pos(r.fresh.flatMap(p=>p.map(w=>w.delta.semanticDistinctiveness)))).length,allFourDevelopmentAndFreshPositive:rows.filter(r=>pos([...r.a,...r.b,...r.fresh.flatMap(p=>p.map(w=>w.delta.semanticDistinctiveness))])).length},groups:Object.fromEntries(Object.entries(groups).map(([k,rs])=>[k,Object.fromEntries(WIDTHS.map((w,i)=>[w,metric(rs,i)]))])),rows,limitations:'Fresh fixtures are common across all seeds and genomes; descriptive finite-panel results, not independent candidate samples or human-memory evidence. Paired per-story variance is conditional on each fixed genome and panel, not a population confidence interval. No selection or promotion.'};
}
