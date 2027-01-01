// Independent grouped capacity census with per-word evidence filters.
// No candidate genome is constructed or marked qualified by this experiment.
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {readFileSync,writeFileSync} from 'node:fs';
import {pathToFileURL} from 'node:url';
import {compileGenome} from './functional-genome.mjs';
import {compileCountedGrammar} from './counted-grammar.mjs';
import {pairGraph} from './glimmerfable-parity-delimited-tails.mjs';
import {validateLexicon,tokenSet} from './glimmerfable-grounded-density.mjs';
import {validateActionAnchors,expandAnchors} from './glimmerfable-action-grounded-tails.mjs';
import {optimiseGates,optimalCounts} from './glimmerfable-optimal-grounding-gates.mjs';
import {unionMass} from './glimmerfable-inflected-tail-union.mjs';
import {frequencyScores,EVIDENCE_SHA} from './glimmerfable-frequency-floor.mjs';
import {syllableScores} from './glimmerfable-syllable-budget.mjs';
import {BASE_ID,minimumSchedule} from './checksum-width-ablation.mjs';
const sha=x=>createHash('sha256').update(x).digest('hex');
export const DOMAIN='BFL-glimmerfable-broad-tail-census/1';
// Group roots by exact original successor and Cartesian group membership.
// Cache a unique suffix union for that partition, then count only legal
// pairs for each possible first-token syllable bin. No pair enumeration.
export function projectedMass(graph,groups,anchors,scores,syllables,cap,floor,{retainLanguages=false,maxGroups=24}={}){
 assert.ok([2,3,4,5,6].includes(cap)&&Number.isInteger(floor)&&floor>=0);
 assert.ok(Number.isInteger(maxGroups)&&maxGroups>=24&&maxGroups<=32);
 assert.ok(Array.isArray(groups)&&groups.length<=maxGroups);
 const eligible=w=>scores.has(w)&&scores.get(w)>=floor&&syllables.has(w)&&syllables.get(w)>=1&&syllables.get(w)<=3;
 const roots=new Map(),suffixes=new Map(),ids=new Set();
 for(const e of graph.nodes[graph.start].edges){
  const n=graph.nodes[e.to];assert.equal(n.accept,false);
  suffixes.set(e.to,n.edges.flatMap(s=>{assert.ok(graph.nodes[s.to].accept&&!graph.nodes[s.to].edges.length);return s.words;}));
  for(const w of e.words)if(eligible(w)){assert.ok(!roots.has(w));roots.set(w,{old:e.to,groups:[]});}
 }
 for(const [i,g] of groups.entries()){
  assert.ok(!ids.has(g.id));ids.add(g.id);
  for(const ws of [g.first,g.second])assert.ok(Array.isArray(ws)&&ws.length>0&&ws.length<=6000&&new Set(ws).size===ws.length&&ws.every(w=>/^[a-z]{1,64}$/.test(w)));
  for(const w of g.first)if(eligible(w)){
   if(!roots.has(w))roots.set(w,{old:null,groups:[]});roots.get(w).groups.push(i);
  }
 }
 const memo=new Map(),fullRows=[],anchoredRows=[],languages=retainLanguages?new Map():null;
 for(const [word,p] of roots){
  const key=JSON.stringify([p.old,p.groups]);
  if(!memo.has(key)){
   const suffix=new Set([...(suffixes.get(p.old)??[]),...p.groups.flatMap(i=>groups[i].second)]);
   const full=[0n,0n,0n,0n],anchored=[0n,0n,0n,0n];
   for(const w of suffix)if(eligible(w)){
    const k=syllables.get(w);assert.ok(Number.isInteger(k));full[k]++;if(anchors.has(w))anchored[k]++;
   }
   memo.set(key,{full,anchored,...(retainLanguages?{suffix:[...suffix].filter(eligible).sort(),signatures:new Map()}: {})});
  }
  const b=memo.get(key),limit=Math.min(3,cap-syllables.get(word));
  let F=0n,A=0n;
  for(let k=1;k<=limit;k++){F+=b.full[k];A+=b.anchored[k];}
  if(anchors.has(word))A=F;
  if(F)fullRows.push({word,pairs:F});if(A)anchoredRows.push({word,pairs:A});
  if(languages&&F){
   const signature=hit=>{
    const k=limit+':'+hit;
    if(!b.signatures.has(k))b.signatures.set(k,JSON.stringify(b.suffix.filter(w=>syllables.get(w)<=limit&&(!hit||anchors.has(w)))));
    return b.signatures.get(k);
   };
   languages.set(word,{full:signature(false),anchored:A?signature(!anchors.has(word)):null});
  }
 }
 return {fullRows,anchoredRows,partitions:memo.size,...(languages?{languages}:{}),F:fullRows.reduce((n,r)=>n+r.pairs,0n),A:anchoredRows.reduce((n,r)=>n+r.pairs,0n)};
}
const MODES=['four-of-ten','one-per-two'];
export function capacityRows(u,opening){
 if(!u.A||!u.F)return {mass:[String(u.A),String(u.F)],partitions:u.partitions,modes:[]};
 const g=optimiseGates(u.fullRows,u.anchoredRows);
 assert.equal(g.A,u.A);assert.equal(g.F,u.F);
 // optimalCounts expects per-scene radices, aggregated over eight scenes.
 assert.ok(opening.every(n=>n%8n===0n));
 const modes=MODES.map(mode=>{
  const total=optimalCounts(opening.map(n=>n/8n),g.A,g.F,g.H,g.M,mode);
  return {mode,capacity21:String(total[21]),capacity22:String(total[22]),capacity23:String(total[23]),
   schedules:[16,24,32].map(bits=>({bits,words:minimumSchedule(w=>total[w]??0n,bits).slice(0,2)})),
   reaches21and22:total[21]>=(1n<<272n)&&total[22]>=(1n<<280n)};
 });
 return {mass:[g.A,g.F,g.H,g.M].map(String),partitions:u.partitions,modes};
}
function main(){
 const [frozenPath,lexPath,anchorPath,evidencePath,manifestPath,parentPath,openingPath,out]=process.argv.slice(2);assert.ok(out);
 const raw=readFileSync(frozenPath),frozen=JSON.parse(raw),graph=frozen.resources.sentences[0].graph;
 assert.equal(compileGenome(frozen).id,BASE_ID);
 const lex=JSON.parse(readFileSync(lexPath)),pack=JSON.parse(readFileSync(anchorPath));
 validateLexicon(lex,graph);validateActionAnchors(pack,graph);assert.equal(pack.baseSha256,sha(raw));
 const evRaw=readFileSync(evidencePath),ev=JSON.parse(evRaw);assert.equal(sha(evRaw),EVIDENCE_SHA);
 const mRaw=readFileSync(manifestPath),m=JSON.parse(mRaw),pRaw=readFileSync(parentPath),p=JSON.parse(pRaw),oRaw=readFileSync(openingPath),o=JSON.parse(oRaw);
 assert.equal(m.schema,'BFL-broad-tail-census/1');assert.equal(m.parentReportSha256,sha(pRaw));assert.equal(m.parentExtensionSha256,p.extensionSha256);
 assert.equal(m.evidenceSha256,EVIDENCE_SHA);assert.equal(m.groups.length,24);assert.equal(m.parentGroupCount,20);
 assert.equal(p.expandedPairs,'82333544');assert.equal(p.bits,16);assert.ok(p.results.every(r=>r.status==='qualified'));
 assert.equal(o.schema,'BFL-glimmerfable-transitive-opening-density/1');assert.equal(o.parentReportSha256,sha(pRaw));
 assert.ok(o.results.every(r=>r.status==='qualified'&&r.schedule[0]===22&&r.schedule[1]===23&&JSON.stringify(r.openingAfter)==='["10272","6491904"]'));
 const opening=[10272n,6491904n],full=pairGraph(graph),anchors=expandAnchors(tokenSet(lex,255),pack,'troponym'),scores=frequencyScores(ev),syllables=syllableScores(ev);
 const baseline=m.groups.slice(0,20);
 const u=unionMass(full,baseline,anchors),g=optimiseGates(u.fullRows,u.anchoredRows);
 assert.deepEqual([g.A,g.F,g.H,g.M].map(String),['37504283','82333544','20887507','61408664']);
 const projected=projectedMass(full,baseline,anchors,scores,syllables,6,253);
 // Compare fixed-anchor/full mass only: the existing qualified gate
 // assignment was optimised before projection, not after filtering.
 assert.equal(String(projected.A),'36237898');assert.equal(String(projected.F),'79676572');
 const rows=[];let previous=u.F;
 for(let i=20;i<=24;i++){
  const groups=m.groups.slice(0,i),unfiltered=unionMass(full,groups,anchors);
  assert.ok(unfiltered.F>=previous);
  rows.push({groups:i,lastGroup:i===20?null:groups.at(-1).id,additionalPairs:String(unfiltered.F-previous),unfiltered:capacityRows(unfiltered,opening),
   projections:[4,5,6].flatMap(cap=>[250,253,300,350].map(floor=>({cap,floor,...capacityRows(projectedMass(full,groups,anchors,scores,syllables,cap,floor),opening)})))});
  previous=unfiltered.F;
 }
 const result={schema:DOMAIN,manifestSha256:sha(mRaw),parentReportSha256:sha(pRaw),openingReportSha256:sha(oRaw),opening:opening.map(String),rows,selectedModel:null,finalModelEligible:false,humanMemorabilityMeasured:false,limitations:'Independent mathematical capacity census; gates are reoptimised after projection, resource budgets and unambiguous parsing not yet checked. Broad class labels not attested or human-reviewed.'};
 writeFileSync(out,JSON.stringify(result,null,2)+'\n',{flag:'wx'});
 console.log(JSON.stringify(result,null,2));
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href)main();
