// Action-grounded tail ablation; public synthetic fixtures only.
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {readFileSync,writeFileSync,mkdirSync} from 'node:fs';
import {join} from 'node:path';
import {pathToFileURL} from 'node:url';
import {compileCountedGrammar} from './counted-grammar.mjs';
import {compileGenome,LARGE_SCHEMA,SIZES} from './functional-genome.mjs';
import {makeSeed} from './functional-seeds.mjs';
import {makeFixedSeed} from './functional-founders.mjs';
import {verifyConstruction} from './functional-certificate.mjs';
import {counts,traceFor} from './glimmerfable-bass-ben-stories.mjs';
import {minimumSchedule,WIDTHS,BASE_ID} from './checksum-width-ablation.mjs';
import {validateLexicon,anchoredGraph,anchoredCounts} from './glimmerfable-grounded-density.mjs';
import {expandOpenings,phaseCounts,inspect as inspectFinite,PACK_PATH} from './glimmerfable-finite-action-openings.mjs';
import {shortGraph} from './glimmerfable-periodic-grounding.mjs';
import {CAPTIONS} from './glimmerfable-compact-scene-openings.mjs';
import {POLICIES,sumCounts,shares,DOMAIN as FIXTURE_DOMAIN} from './glimmerfable-local-scene-density.mjs';
import {audit as orientationAudit} from './glimmerfable-character-led-events.mjs';

export const DOMAIN='BFL-glimmerfable-action-grounded-tails/1';
export const PERIODS=Object.freeze([3,4]);
export const MODES=Object.freeze(['noun-only','authored','synset','troponym']);
const at=(xs,i)=>xs[i]??0n;
const sha=x=>createHash('sha256').update(x).digest('hex');
const unique=xs=>[...new Set(xs)].sort();
const radices=g=>{const r=compileCountedGrammar('radix',g).rows;return [2,3].map(w=>r.find(x=>x.words===w)?.capacity??0n);};

export function validateActionAnchors(pack,graph){
 assert.equal(pack.schema,'BFL-glimmerfable-action-anchors/1');
 assert.equal(pack.baseId,BASE_ID);assert.equal(pack.wordnetVersion,'3.0');
 const vocab=new Set(Object.values(graph.nodes).flatMap(n=>n.edges.flatMap(e=>e.words)));
 assert.equal(pack.vocabulary,vocab.size);
 assert.deepEqual(pack.groups.map(g=>g.setting),CAPTIONS.groups.map(g=>g.setting));
 for(const g of pack.groups){
  for(const k of MODES.slice(1))assert.ok(Array.isArray(g[k])&&new Set(g[k]).size===g[k].length&&g[k].every(w=>vocab.has(w)));
  assert.ok(g.authored.every(w=>g.synset.includes(w))&&g.synset.every(w=>g.troponym.includes(w)));
 }
}
export function expandAnchors(nounTokens,pack,mode){
 assert.ok(MODES.includes(mode));
 return new Set([...nounTokens,...(mode==='noun-only'?[]:pack.groups.flatMap(g=>g[mode]))]);
}
export function audit(graph,lex,anchorPack,policy,mode,period){
 assert.ok(POLICIES.includes(policy)&&MODES.includes(mode)&&PERIODS.includes(period));
 validateActionAnchors(anchorPack,graph);
 const parent=orientationAudit(graph,lex,policy,'bidirectional');
 const {sentences,openingRadices,actions}=expandOpenings(parent,'both');
 const fullGraph=shortGraph(graph),full=radices(fullGraph);
 const nounTokens=parent.global,global=expandAnchors(nounTokens,anchorPack,mode),anchored=anchoredCounts(graph,global);
 assert.ok(anchored.every((n,i)=>n>=parent.globalRadices[i]));
 const grounded=mode==='noun-only'?sentences.find(s=>s.id==='global').graph:anchoredGraph(graph,global);
 assert.deepEqual(radices(grounded),anchored);
 const states=[parent.resource.stories[0].states[0]];
 for(let i=0;i<period;i++)states.push({accept:true,edges:[{grammar:i===0?'global':'unrestricted',to:1+(i+1)%period,maxWords:3}]});
 const resource={sentences:[...sentences.map(s=>s.id==='global'?{id:s.id,graph:grounded}:s),{id:'unrestricted',graph:fullGraph}],stories:[{id:'story',states}]};
 const tails=phaseCounts(anchored,full,period)[0],nounTails=phaseCounts(parent.globalRadices,full,period)[0],[a,b]=openingRadices;
 const byBranch=parent.subjects.map(()=>tails.map((_,w)=>a*at(tails,w-2)+b*at(tails,w-3))),total=sumCounts(byBranch);
 const baselineTotal=nounTails.map((_,w)=>8n*(a*at(nounTails,w-2)+b*at(nounTails,w-3)));
 assert.deepEqual(counts(resource,512),total);
 assert.ok(total.every((n,w)=>n>=baselineTotal[w]));
 if(mode==='noun-only')assert.deepEqual(total,baselineTotal);
 assert.ok(byBranch.every(r=>r.every((n,w)=>n===byBranch[0][w])));
 return {...parent,resource,mode,period,actions,openingRadices,fullRadices:full,global,nounTokens,globalRadices:anchored,nounRadices:parent.globalRadices,byBranch,total,baselineTotal};
}
export function inspect(text,built,trace=traceFor(built.resource)){
 const r=inspectFinite(text,built,trace),clauses=text.slice(0,-1).toLowerCase().split('. ').slice(1).map(s=>s.split(' '));
 const nounAnchored=clauses.filter(ws=>ws.some(w=>built.nounTokens.has(w))).length;
 const actionOnly=clauses.filter(ws=>!ws.some(w=>built.nounTokens.has(w))&&ws.some(w=>built.global.has(w))).length;
 assert.equal(nounAnchored+actionOnly,r.anchored);
 return {...r,nounAnchored,actionOnly};
}
function qualify(built,policy,bits){
 const schedule=minimumSchedule(w=>built.total[w]??0n,bits),baseline=minimumSchedule(w=>built.baselineTotal[w]??0n,bits);
 assert.ok(schedule.every((w,i)=>w<=baseline[i]));
 const genome=makeFixedSeed({source:{...makeSeed(),schema:LARGE_SCHEMA,resources:built.resource},checkBytes:bits/8,placement:'prefix',multiplier:17,spread:true,literalCapacity:true});
 const cert=verifyConstruction(genome);assert.equal(cert.status,'construction-verified',JSON.stringify(cert));assert.equal(cert.checksumBits,bits);assert.deepEqual(cert.sizes.map(x=>x.maxWords),schedule);
 const c=compileGenome(genome),trace=traceFor(built.resource),witnesses=[];
 for(const size of SIZES){
  const fixtures=['00'.repeat(size),'ff'.repeat(size),...Array.from({length:size<=33?64:1},(_,i)=>Array.from({length:Math.ceil(size/32)},(_,j)=>sha(FIXTURE_DOMAIN+':'+size+':'+i+':'+j)).join('').slice(0,size*2))];
  for(const [i,payload] of fixtures.entries()){
   const e=c.run('encode',[payload]).value;assert.equal(e.tag,'some');assert.equal(e.value.split(' ').length,schedule[SIZES.indexOf(size)]);
   assert.deepEqual(c.run('decode',[e.value]).value,{tag:'some',value:payload});
   const row=inspect(e.value,built,trace);
   if(size<=33&&i>=2)witnesses.push({size,index:i-2,text:e.value,textSha256:sha(e.value),...row});
  }
 }
 const observed=[32,33].map(size=>{
  const ws=witnesses.filter(x=>x.size===size);assert.equal(ws.length,64);
  return {size,witnesses:64,characters:unique(ws.map(x=>x.character)),settings:unique(ws.map(x=>x.setting)),openingCounts:{two:ws.filter(x=>x.openingWords===2).length,three:ws.filter(x=>x.openingWords===3).length},tenseCounts:{past:ws.filter(x=>x.tense==='past').length,present:ws.filter(x=>x.tense==='present').length},tailClauses:ws.reduce((n,x)=>n+x.tailClauses,0),required:ws.reduce((n,x)=>n+x.required,0),anchored:ws.reduce((n,x)=>n+x.anchored,0),nounAnchored:ws.reduce((n,x)=>n+x.nounAnchored,0),actionOnly:ws.reduce((n,x)=>n+x.actionOnly,0)};
 });
 const distribution=[32,33].map((size,i)=>({size,words:schedule[i],settings:shares(built.byBranch,schedule[i]).map((r,j)=>({setting:CAPTIONS.groups[j].setting,...r}))}));
 assert.ok(distribution.every(d=>d.settings.every(s=>s.ppm===125000)));
 return {policy,mode:built.mode,period:built.period,genome,id:c.id,certificate:cert,schedule,baseline,observed,distribution,witnesses,openingRadices:built.openingRadices.map(String),fullRadices:built.fullRadices.map(String),anchoredRadices:built.globalRadices.map(String),nounRadices:built.nounRadices.map(String),anchorTokens:built.global.size,nounTokens:built.nounTokens.size,capacity22:built.total[22].toString(),capacity22FloorBits:built.total[22].toString(2).length-1};
}
function main(){
 const [input,lexPath,anchorPath,out,width]=process.argv.slice(2),bits=Number(width);assert.ok(input&&lexPath&&anchorPath&&out&&WIDTHS.includes(bits));
 const frozenRaw=readFileSync(input),frozen=JSON.parse(frozenRaw),lexRaw=readFileSync(lexPath),lex=JSON.parse(lexRaw);
 assert.equal(compileGenome(frozen).id,BASE_ID);
 const graph=frozen.resources.sentences[0].graph;validateLexicon(lex,graph);
 const anchorRaw=readFileSync(anchorPath),anchorPack=JSON.parse(anchorRaw);validateActionAnchors(anchorPack,graph);
 assert.equal(anchorPack.baseSha256,sha(frozenRaw));assert.equal(anchorPack.actionPackSha256,sha(readFileSync(PACK_PATH)));
 mkdirSync(out,{recursive:true});const results=[];
 for(const policy of POLICIES)for(const mode of MODES)for(const period of PERIODS){
  try{
   const built=audit(graph,lex,anchorPack,policy,mode,period),{genome,...row}=qualify(built,policy,bits);
   writeFileSync(join(out,row.id+'.genome.json'),JSON.stringify(genome)+'\n');
   results.push({...row,status:'canonical-roundtrips-passed'});
  }catch(e){results.push({policy,mode,period,status:'rejected',reason:String(e.message).slice(0,500)});}
 }
 const report={schema:DOMAIN,bits,baseId:BASE_ID,baseSha256:sha(frozenRaw),lexiconSha256:sha(lexRaw),actionPackSha256:sha(readFileSync(PACK_PATH)),anchorPackSha256:sha(anchorRaw),results,selectedModel:null,finalModelEligible:false,humanMemorabilityMeasured:false,limitations:'Activity anchors extend noun surface grounding. Primary-sense membership and one-hop relations do not resolve context or establish narrative coherence. Canonical recovery only.'};
 writeFileSync(join(out,'report.json'),JSON.stringify(report,null,2)+'\n',{flag:'wx'});
 console.log(JSON.stringify({bits,results:results.map(({witnesses,certificate,...r})=>r)},null,2));
 assert.ok(results.every(r=>r.status==='canonical-roundtrips-passed'),'Inspect rejected action-grounding arms');
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href)main();
