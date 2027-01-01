// Conditional exact capacity census for disjoint one-word cues and captions.
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {readFileSync,writeFileSync} from 'node:fs';
import {join} from 'node:path';
import {pathToFileURL} from 'node:url';
import {compileGenome} from './functional-genome.mjs';
import {pairGraph} from './glimmerfable-parity-delimited-tails.mjs';
import {validateLexicon,tokenSet} from './glimmerfable-grounded-density.mjs';
import {validateActionAnchors,expandAnchors} from './glimmerfable-action-grounded-tails.mjs';
import {frequencyScores,EVIDENCE_SHA} from './glimmerfable-frequency-floor.mjs';
import {syllableScores} from './glimmerfable-syllable-budget.mjs';
import {BASE_ID} from './checksum-width-ablation.mjs';
import {projectedMass} from './glimmerfable-broad-tail-census.mjs';
import {openingMass} from './glimmerfable-transitive-opening-density.mjs';
const sha=x=>createHash('sha256').update(x).digest('hex');
export const DOMAIN='BFL-glimmerfable-short-opening-census/1';
const IDS={'four-of-ten':'4311fd4f6ada4139c06a9dd71d62f2d327ad3b88526ad8600ce812696695fab7','one-per-two':'ceb6f340867aa3735eebf3801779818f884ff523ab567bd88f2ebe042eb43bf2'};
const needed=(capacity,target,tail)=>capacity>=target?0n:(target-capacity+tail-1n)/tail;
export function requirements(c21,c22,evenOpening,bits){
 assert.ok([16,24,32].includes(bits)&&c21>=0n&&c22>0n&&evenOpening>0n&&c22%evenOpening===0n);
 const tail=c22/evenOpening,targets=[1n<<BigInt(256+bits),1n<<BigInt(264+bits)];
 return {tail,targets,cues:needed(c21,targets[0],tail),captions:needed(c22,targets[1],tail)};
}
// Reserve existing opening roots, then choose exactly the necessary single
// cues from eligible anchor nouns in minimum lost-caption-mass order.
// Select entire two-word root languages rather than truncate suffixes.
export function planOpenings({used,cuePool,captionRows,requirements:req,scores}){
 assert.ok(used instanceof Set&&cuePool instanceof Set&&captionRows instanceof Map);
 const pool=[...cuePool].filter(w=>!used.has(w));
 const cost=w=>BigInt(captionRows.get(w)?.length??0);
 pool.sort((a,b)=>cost(a)<cost(b)?-1:cost(a)>cost(b)?1:(scores.get(b)??0)-(scores.get(a)??0)||(a<b?-1:a>b?1:0));
 const maxCues=BigInt(pool.length),cues=pool.slice(0,Number(req.cues<maxCues?req.cues:maxCues)),reserved=new Set([...used,...cues]);
 const candidates=[...captionRows].filter(([w,ws])=>!reserved.has(w)&&ws.length);
 candidates.sort((a,b)=>b[1].length-a[1].length||(a[0]<b[0]?-1:a[0]>b[0]?1:0));
 const maxCaptions=candidates.reduce((n,[,ws])=>n+BigInt(ws.length),0n);
 let count=0n;const captions=[],checked=new Set();
 for(const [word,ws] of candidates){
  if(count>=req.captions)break;
  if(!checked.has(ws)){assert.equal(new Set(ws).size,ws.length);checked.add(ws);}
  assert.ok(!reserved.has(word));reserved.add(word);
  // Store only the chosen roots and counts. Reconstruct suffixes from
  // the pinned manifest and projection rather than duplicating millions
  // of tokens in the report, especially for infeasible stronger tags.
  captions.push({word,suffixCount:ws.length});count+=BigInt(ws.length);
 }
 return {cues,captions,cueCapacity:String(cues.length),captionCapacity:String(count),maxCues:String(maxCues),maxCaptions:String(maxCaptions),lostCaptionCapacity:String(cues.reduce((n,w)=>n+cost(w),0n)),feasible:BigInt(cues.length)>=req.cues&&count>=req.captions};
}
export function captionRowsFor(languages,modifiers,heads){
 const out=new Map(),memo=new Map();
 for(const [word,record] of languages){
  if(!modifiers.has(word)||!record.anchored)continue;
  const s=record.anchored;
  if(!memo.has(s))memo.set(s,JSON.parse(s).filter(w=>heads.has(w)));
  if(memo.get(s).length)out.set(word,memo.get(s));
 }
 return out;
}
function main(){
 const [frozenPath,lexPath,anchorPath,evidencePath,manifestPath,censusPath,openingDir,out]=process.argv.slice(2);assert.ok(out);
 const raw=readFileSync(frozenPath),frozen=JSON.parse(raw),graph=frozen.resources.sentences[0].graph;assert.equal(compileGenome(frozen).id,BASE_ID);
 const lex=JSON.parse(readFileSync(lexPath)),pack=JSON.parse(readFileSync(anchorPath));validateLexicon(lex,graph);validateActionAnchors(pack,graph);assert.equal(pack.baseSha256,sha(raw));
 const evRaw=readFileSync(evidencePath),ev=JSON.parse(evRaw);assert.equal(sha(evRaw),EVIDENCE_SHA);
 const mRaw=readFileSync(manifestPath),m=JSON.parse(mRaw),cRaw=readFileSync(censusPath),c=JSON.parse(cRaw),oRaw=readFileSync(join(openingDir,'report.json')),o=JSON.parse(oRaw);
 assert.equal(c.schema,'BFL-glimmerfable-broad-tail-census/1');assert.equal(c.manifestSha256,sha(mRaw));assert.equal(c.openingReportSha256,sha(oRaw));
 assert.equal(m.groups.length,24);assert.equal(c.rows.at(-1).unfiltered.mass[1],'113372083');
 const full=pairGraph(graph),anchors=expandAnchors(tokenSet(lex,255),pack,'troponym'),scores=frequencyScores(ev),syllables=syllableScores(ev);
 const nouns=new Set(),modifiers=new Set();
 for(const a of m.audit){
  assert.ok(/^broad-(nominal|adjectival)-(singular|plural)$/.test(a.id));
  for(const w of Object.keys(a.second))nouns.add(w);
  for(const w of Object.keys(a.first))modifiers.add(w);
 }
 const results=[];
 for(const [mode,id] of Object.entries(IDS)){
  const rec=o.results.find(r=>r.mode===mode);assert.equal(rec.id,id);assert.equal(rec.status,'qualified');
  const parent=JSON.parse(readFileSync(join(openingDir,id+'.genome.json')));assert.equal(compileGenome(parent).id,id);
  const opening=openingMass(parent.resources);assert.deepEqual(opening,[10272n,6491904n]);
  const openingIds=new Set(parent.resources.stories[0].states[0].edges.map(e=>e.grammar));
  const used=new Set(parent.resources.sentences.filter(s=>openingIds.has(s.id)).flatMap(s=>s.graph.nodes[s.graph.start].edges.flatMap(e=>e.words)));
  for(const [cap,floor] of [[6,250],[5,253],[6,253]]){
   const p=c.rows.at(-1).projections.find(p=>p.cap===cap&&p.floor===floor),row=p.modes.find(r=>r.mode===mode);
   const u=projectedMass(full,m.groups,anchors,scores,syllables,cap,floor,{retainLanguages:true});
   assert.equal(String(u.F),p.mass[1]);assert.equal(String(u.A),p.mass[0]);
   const captionRows=captionRowsFor(u.languages,modifiers,nouns);
   const cuePool=new Set([...nouns].filter(w=>anchors.has(w)&&scores.has(w)&&scores.get(w)>=floor&&syllables.has(w)&&syllables.get(w)<=3));
   for(const bits of [16,24,32]){
    const c21=BigInt(row.capacity21),c22=BigInt(row.capacity22),req=requirements(c21,c22,opening[0],bits);
    const plan=planOpenings({used,cuePool,captionRows,requirements:req,scores});
    const capacity21=c21+BigInt(plan.cueCapacity)*req.tail,capacity22=c22+BigInt(plan.captionCapacity)*req.tail;
    assert.equal(plan.feasible,capacity21>=req.targets[0]&&capacity22>=req.targets[1]);
    results.push({mode,cap,floor,bits,parentId:id,requiredCues:String(req.cues),requiredCaptions:String(req.captions),capacity21:String(capacity21),capacity22:String(capacity22),...plan});
   }
  }
 }
 const report={schema:DOMAIN,manifestSha256:sha(mRaw),censusSha256:sha(cRaw),openingReportSha256:sha(oRaw),results,selectedModel:null,finalModelEligible:false,humanMemorabilityMeasured:false,limitations:'Conditional counts only. One-word lexical cues and broad nominal captions are controlled alternatives, not final narratives. Compiler limits, parser changes and actual recovery not yet qualified.'};
 writeFileSync(out,JSON.stringify(report,null,2)+'\n',{flag:'wx'});
 console.log(JSON.stringify({...report,results:results.map(({cues,captions,...r})=>({...r,cueCount:cues.length,captionRoots:captions.length}))},null,2));
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href)main();
