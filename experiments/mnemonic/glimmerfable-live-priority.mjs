// Public deterministic transfer fixtures only. No real entropy or production selector.
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {readFileSync,writeFileSync} from 'node:fs';
import {join} from 'node:path';
import {pathToFileURL} from 'node:url';
import {loadModels,publicRecord,decodeExplicit,crossDecode} from './glimmerfable-profile-recovery.mjs';
import {panelFixtures} from './fixed-fitness-panel.mjs';
import {trainQuality,scoreStory} from './quality-model.mjs';
import {validateLexicalEvidence,lexicalConfusions,scoreRecallDistinctiveness} from './lexical-fitness.mjs';
import {validateSemanticEmbeddings} from './semantic-quality-features.mjs';
import {createSemanticDistinctivenessScorer} from './semantic-distinctiveness.mjs';

const sha=b=>createHash('sha256').update(b).digest('hex');
const ledger=n=>JSON.parse(readFileSync(new URL('../../docs/research-paper/'+n,import.meta.url)));
const checked=(path,digest)=>{const raw=readFileSync(path);assert.equal(sha(raw),digest,'Pinned input mismatch');return raw;};
const read=(path,digest)=>JSON.parse(checked(path,digest));
export const OBJECTIVES=Object.freeze(['coherent','recallDistinctiveness','semanticDistinctiveness','compactness']);
export const HEADS=Object.freeze([...OBJECTIVES.slice(0,3),'absurd','diligent']);
const permutations=xs=>xs.length?xs.flatMap((x,i)=>permutations(xs.filter((_,j)=>i!==j)).map(t=>[x,...t])):[[]];
export const ORDERS=Object.freeze([...permutations(OBJECTIVES),['absurd',...OBJECTIVES],['diligent',...OBJECTIVES]].map(Object.freeze));
export const DOMAIN='BFL-glimmerfable-live-priority/1';
export function transferFixtures(){
 return [32,33].flatMap(bytes=>Array.from({length:32},(_,index)=>{
  const d=DOMAIN+':'+bytes+':'+index;
  return {bytes,index,payload:(sha(d)+sha(d+':extra')).slice(0,bytes*2)};
 }));
}
function value(r,k){return k==='compactness'?-r.words:r.scores[k];}
export function choose(rows,order){
 assert.ok(rows.length&&new Set(rows.map(r=>r.genomeId)).size===rows.length);
 assert.ok(ORDERS.some(o=>JSON.stringify(o)===JSON.stringify(order)),'Unknown priority order');
 for(const r of rows){
  assert.ok(Number.isInteger(r.words)&&r.words>0);
  assert.ok(order.every(k=>Number.isFinite(value(r,k))&&(k==='compactness'||value(r,k)>=0&&value(r,k)<=1)));
 }
 let remaining=rows.slice();
 for(const k of order){
  const best=Math.max(...remaining.map(r=>value(r,k)));
  remaining=remaining.filter(r=>value(r,k)===best);
 }
 return remaining;
}
function summarize(fixtures,ids){
 const byProfile={};
 for(const order of ORDERS){
  const key=order.join('/'),selections=fixtures.map(f=>f.profiles[key]);
  byProfile[key]={meanWords:selections.reduce((s,r)=>s+r.words,0)/selections.length,
   meanScores:Object.fromEntries(HEADS.map(k=>[k,selections.reduce((s,r)=>s+r.meanScores[k],0)/selections.length])),
   memberships:Object.fromEntries(ids.map(g=>[g,selections.filter(r=>r.ids.includes(g)).length])),
   tiedFixtures:selections.filter(r=>r.ids.length>1).length,
   foreignAcceptanceFixtures:selections.filter(r=>r.foreignAcceptance).length,
   foreignWrongPayloadFixtures:selections.filter(r=>r.foreignWrongPayload).length};
 }
 return {fixtures:fixtures.length,distinctWinnerMemberships:fixtures.reduce((s,f)=>s+new Set(Object.values(f.profiles).flatMap(r=>r.ids)).size,0),byProfile};
}
function selections(rows){
 return Object.fromEntries(ORDERS.map(order=>{
  const winners=choose(rows,order);
  assert.ok(winners.every(r=>r.explicitRecovery));
  return [order.join('/'),{ids:winners.map(r=>r.genomeId),words:winners[0].words,
   meanScores:Object.fromEntries(HEADS.map(k=>[k,winners.reduce((s,r)=>s+r.scores[k],0)/winners.length])),
   foreignAcceptance:winners.some(r=>r.attempts.some(a=>a.genomeId!==r.genomeId&&a.outcome!=='rejected')),
   foreignWrongPayload:winners.some(r=>r.attempts.some(a=>a.genomeId!==r.genomeId&&a.outcome==='different-payload'))}];
 }));
}
export function scorers(extended,genomes){
 const l=ledger('matched-fitness-extended-results-v1.json').source;
 const evidence=join(extended,'fitness-evidence');
 const lexical=validateLexicalEvidence(read(join(evidence,'pronunciation.json'),l.evidenceSha256.pronunciation));
 const semantic=validateSemanticEmbeddings(read(join(evidence,'semantic-embeddings.json'),l.evidenceSha256.embeddings));
 checked(join(evidence,'vocabulary.txt'),l.evidenceSha256.vocabulary);
 const {model}=trainQuality(read(new URL('./quality-labels-v0.json',import.meta.url),l.labelsSha256));
 return new Map([...genomes].map(([id,g])=>{
  const c=lexicalConfusions(lexical,g),s=createSemanticDistinctivenessScorer(g,semantic);
  return [id,text=>{
   const q=scoreStory(model,text);
   const r=scoreRecallDistinctiveness(lexical,text,c.confusable);
   const v=s.score(text);
   const scores={coherent:q.coherent,recallDistinctiveness:r.recallDistinctiveness,semanticDistinctiveness:v.semanticDistinctiveness,absurd:q.absurd,diligent:q.diligent};
   assert.ok(Object.values(scores).every(x=>Number.isFinite(x)&&x>=0&&x<=1));
   return scores;
  }];
 }));
}
export function run({panel,profiles,models,bounds,score}){
 const ids=panel.models.map(m=>m.id);
 assert.equal(ids.length,10);assert.deepEqual([...models.keys()],ids);
 assert.deepEqual(profiles.models,panel.models);
 const oldRows=new Map(panel.rows.map(r=>[r.genomeId+'/'+r.fixture,r]));
 assert.equal(oldRows.size,panel.rows.length);assert.equal(oldRows.size,640);
 const original=panelFixtures(),fresh=transferFixtures();
 assert.equal(sha(JSON.stringify(original)),panel.source.fixtureDigest);
 assert.equal(new Set([...original,...fresh].map(f=>f.payload)).size,128);
 let archivedScoreChecks=0,archivedProfileChecks=0;
 function encode(f,id,cross){
  const enc=models.get(id).run('encode',[f.payload]).value;
  assert.equal(enc.tag,'some');
  const text=enc.value,words=text.trim().split(/\s+/).length;
  assert.ok(words<=bounds.get(id).find(r=>r.size===f.bytes).maxWords);
  assert.equal(decodeExplicit(publicRecord(id,f.bytes,text),models),f.payload);
  const scores=score.get(id)(text);
  const row={genomeId:id,bytes:f.bytes,index:f.index,textSha256:sha(text),words,scores,explicitRecovery:true};
  if(cross){
   row.attempts=crossDecode(text,f.payload,models);
   assert.equal(row.attempts.find(a=>a.genomeId===id).outcome,'same-payload');
  }
  return row;
 }
 // Validate historical live scores and exact old four-objective top sets before fresh fixtures.
 for(const f of original){
  const rows=ids.map(id=>encode(f,id,false));
  for(const r of rows){
   const old=oldRows.get(r.genomeId+'/'+f.bytes+':'+f.index);
   assert.equal(r.textSha256,old.textSha256);assert.equal(r.words,old.words);
   for(const k of OBJECTIVES.slice(0,3)){
    assert.equal(r.scores[k],old.historicalProxies[k],'Historical proxy replay mismatch: '+k);
    archivedScoreChecks++;
   }
  }
  for(const [pool,eligible] of [['all',rows],['glimmer',rows.slice(2)]]){
   const archived=profiles.summary[f.bytes][pool].fixtures[f.index];
   assert.equal(archived.index,f.index);
   for(const o of ORDERS.slice(0,24)){
    assert.deepEqual(choose(eligible,o).map(r=>r.genomeId),archived.profiles[o.join('/')].ids);
    archivedProfileChecks++;
   }
  }
 }
 const rows=[],summary={};
 for(const w of [32,33]){
  const fixtures={all:[],glimmer:[]};
  for(const f of fresh.filter(f=>f.bytes===w)){
   const cohort=ids.map(id=>encode(f,id,true));rows.push(...cohort);
   for(const [pool,eligible] of [['all',cohort],['glimmer',cohort.slice(2)]]){
    fixtures[pool].push({index:f.index,profiles:selections(eligible)});
   }
  }
  summary[w]=Object.fromEntries([['all',ids],['glimmer',ids.slice(2)]].map(([p,ids])=>[p,{
   ids,fixtures:fixtures[p],aggregate:summarize(fixtures[p],ids)}]));
 }
 return {schema:'BFL-glimmerfable-live-priority/1',domain:DOMAIN,fixtureDigest:sha(JSON.stringify(fresh)),
  models:panel.models,orders:ORDERS,scoreHeads:HEADS,archivedScoreChecks,archivedProfileChecks,rows,summary,
  selectedModel:null,humanMemorabilityMeasured:false,limitations:'Public transfer fixtures, frozen proxy fit and explicit genome-ID recovery. No human preference evidence or production promotion.'};
}
function main(){
 const [frozen,extended,original,panelPath,profilesPath,out]=process.argv.slice(2);
 assert.ok(out,'Usage: glimmerfable-live-priority.mjs FROZEN EXTENDED ORIGINAL PANEL PROFILES OUT');
 const l=ledger('glimmerfable-profile-recovery-hosted-v1.json');
 const panel=read(panelPath,l.panelSha256),profiles=read(profilesPath,l.priorityReportSha256);
 const {models,bounds,genomes}=loadModels(frozen,extended,original,panel);
 const report=run({panel,profiles,models,bounds,score:scorers(extended,genomes)});
 report.panelSha256=l.panelSha256;report.priorityReportSha256=l.priorityReportSha256;
 writeFileSync(out,JSON.stringify(report,null,2)+'\n',{flag:'wx'});
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href)main();
