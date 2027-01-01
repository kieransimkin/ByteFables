// Globally screened opening and tail construction; frozen controls remain intact.
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {readFileSync,writeFileSync,mkdirSync} from 'node:fs';
import {join} from 'node:path';
import {pathToFileURL} from 'node:url';
import {compileGenome,XL_SCHEMA,XL_RESOURCE_LIMITS,SIZES} from './functional-genome.mjs';
import {makeSeed} from './functional-seeds.mjs';
import {makeFixedSeed} from './functional-founders.mjs';
import {verifyConstruction} from './functional-certificate.mjs';
import {compileCountedGrammar} from './counted-grammar.mjs';
import {pruneLanguage} from './grammar-language-policy.mjs';
import {pairGraph} from './glimmerfable-parity-delimited-tails.mjs';
import {validateLexicon,tokenSet} from './glimmerfable-grounded-density.mjs';
import {validateActionAnchors,expandAnchors} from './glimmerfable-action-grounded-tails.mjs';
import {frequencyScores,EVIDENCE_SHA} from './glimmerfable-frequency-floor.mjs';
import {syllableScores} from './glimmerfable-syllable-budget.mjs';
import {BASE_ID,minimumSchedule} from './checksum-width-ablation.mjs';
import {projectedMass} from './glimmerfable-broad-tail-census.mjs';
import {exclusiveEvents,reserveEventSlot,verifyEventTrace,reserveCommandSlot,verifyCommandTrace} from './glimmerfable-event-quota.mjs';
import {buildTripleCycle,inspectTripleCycle} from './glimmerfable-screened-triple-cycle.mjs';
import {materializeProjected} from './glimmerfable-direct-tail-materialization.mjs';
import {wordMachine,proveSegmentation} from './stateful-segmentation-proof.mjs';
import {createStatefulWordLayout} from './stateful-word-layout.mjs';
import {requiredAnchors} from './glimmerfable-adaptive-grounding.mjs';
import {traceFor} from './glimmerfable-bass-ben-stories.mjs';
const sha=x=>createHash('sha256').update(x).digest('hex');
const DOMAIN='BFL-glimmerfable-whole-story-palette/1';
const IDS={'four-of-ten':'4311fd4f6ada4139c06a9dd71d62f2d327ad3b88526ad8600ce812696695fab7','one-per-two':'ceb6f340867aa3735eebf3801779818f884ff523ab567bd88f2ebe042eb43bf2'};
export function graphWords(graph){return new Set(Object.values(graph.nodes).flatMap(n=>n.edges.flatMap(e=>e.words)));}
export function filterOpenings(parent,allowed){
 const root=parent.stories[0].states[0],ids=new Set(root.edges.map(e=>e.grammar)),sentences=[],receipts=[];
 const capacity=(id,g)=>[2,3].map(w=>String(g?compileCountedGrammar(id,g).rows.find(r=>r.words===w)?.capacity??0n:0n));
 for(const s of parent.sentences){
  if(!ids.has(s.id))continue;
  const graph=pruneLanguage({start:s.graph.start,nodes:Object.fromEntries(Object.entries(s.graph.nodes).map(([id,n])=>[id,{accept:n.accept,edges:n.edges.map(e=>({...e,words:e.words.filter(w=>allowed.has(w))})).filter(e=>e.words.length)}]))});
  if(graph)sentences.push({id:s.id,graph});
  receipts.push({id:s.id,before:capacity(s.id,s.graph),after:capacity(s.id,graph),keptWords:graph?graphWords(graph).size:0});
 }
 const kept=new Set(sentences.map(s=>s.id));
 const stories=parent.stories.map((s,i)=>i===0?{...s,states:s.states.map((st,j)=>j===0?{...st,edges:st.edges.filter(e=>kept.has(e.grammar))}:st)}:s);
 return {parent:{sentences,stories},receipts};
}
function qualify(resource,total,policy,mode,allowed,anchors,scores,syllables,cap,floor,groups,variant){
 const schedule=minimumSchedule(w=>total[w]??0n,16);
 const genome=makeFixedSeed({source:{...makeSeed(),schema:XL_SCHEMA,resources:resource},checkBytes:2,placement:'prefix',multiplier:17,spread:true,literalCapacity:true});
 const c=compileGenome(genome),cert=verifyConstruction(genome),proof=proveSegmentation(wordMachine(resource));
 assert.equal(cert.status,'construction-verified');assert.equal(cert.checksumBits,16);
 assert.deepEqual(cert.sizes.map(s=>s.maxWords),schedule);assert.equal(proof.status,'unambiguous');
 const vocabulary=new Set(resource.sentences.flatMap(s=>[...graphWords(s.graph)]));
 assert.ok([...vocabulary].every(w=>allowed.has(w)));
 const layout=createStatefulWordLayout(genome),trace=traceFor(resource),witnesses=[],openingForms={},groupHits=Object.fromEntries(groups.map(g=>[g.id,0]));
 const memberships=groups.map(g=>({id:g.id,first:new Set(g.first),second:new Set(g.second)}));
 let canonical=0,wordsOnly=0,tailClauses=0,requiredEventClauses=0,requiredCommandClauses=0,requiredTripleClauses=0;
 for(const size of SIZES){
  const fixtures=['00'.repeat(size),'ff'.repeat(size),...Array.from({length:size<=33?64:1},(_,i)=>Array.from({length:Math.ceil(size/32)},(_,j)=>sha(DOMAIN+':'+size+':'+i+':'+j)).join('').slice(0,size*2))];
  for(const [index,payload] of fixtures.entries()){
   const e=c.run('encode',[payload]).value;assert.equal(e.tag,'some');const path=trace(e.value);assert.ok(path);
   const eventCount=['event-quota','event-command-quota'].includes(variant)?verifyEventTrace(path):0;
   const commandCount=variant==='event-command-quota'?verifyCommandTrace(path):0;
   assert.equal(e.value.split(' ').length,schedule[SIZES.indexOf(size)]);assert.deepEqual(c.run('decode',[e.value]).value,{tag:'some',value:payload});canonical++;
   const [op,...tails]=e.value.slice(0,-1).toLowerCase().split('. ').map(s=>s.split(' '));
   assert.ok([2,3].includes(op.length));assert.ok(op.every(w=>allowed.has(w)));
   const mixed=variant==='triple-cycle';
   assert.ok(tails.every(ws=>(ws.length===2||mixed&&ws.length===3)&&ws.every(w=>allowed.has(w)&&scores.has(w)&&scores.get(w)>=floor&&syllables.has(w))&&ws.reduce((n,w)=>n+syllables.get(w),0)<=cap+(ws.length===3?2:0)));
   const audit=mixed?inspectTripleCycle(path,tails,anchors):{virtualPairs:tails.length,grounded:tails.filter(ws=>ws.some(w=>anchors.has(w))).length,triples:0,commands:0};
   assert.ok(audit.grounded>=requiredAnchors(mode,audit.virtualPairs));
   if(size<=33){
    const result=layout.inspect(e.value.replaceAll('.',''));assert.equal(result.status,'unique-payload');assert.equal(result.parseCount,1);assert.equal(result.payload,payload);wordsOnly++;
    requiredEventClauses+=eventCount;requiredCommandClauses+=commandCount+audit.commands;requiredTripleClauses+=audit.triples;
    const key=path[0]+':'+op.length;openingForms[key]=(openingForms[key]??0)+1;
    for(const ws of tails){tailClauses++;if(ws.length===2)for(const g of memberships)if(g.first.has(ws[0])&&g.second.has(ws[1]))groupHits[g.id]++;}
    if(index>=2)witnesses.push({size,index:index-2,text:e.value,textSha256:sha(e.value),opening:path[0]});
   }
  }
 }
 return {genome,id:c.id,certificate:cert,proof,schedule,vocabulary:vocabulary.size,canonical,wordsOnly,openingForms,tailClauses,requiredEventClauses,requiredCommandClauses,requiredTripleClauses,groupHits,witnesses};
}
function main(){
 const [frozenPath,lexPath,anchorPath,evidencePath,manifestPath,palettePath,openingDir,out,policy,variant='ordinary']=process.argv.slice(2);assert.ok(out&&['exact','near-phone'].includes(policy)&&['ordinary','event-quota','event-command-quota','triple-cycle'].includes(variant));
 const raw=readFileSync(frozenPath),frozen=JSON.parse(raw),graph=frozen.resources.sentences[0].graph;assert.equal(compileGenome(frozen).id,BASE_ID);
 const lex=JSON.parse(readFileSync(lexPath)),pack=JSON.parse(readFileSync(anchorPath));validateLexicon(lex,graph);validateActionAnchors(pack,graph);assert.equal(pack.baseSha256,sha(raw));
 const evRaw=readFileSync(evidencePath),ev=JSON.parse(evRaw);assert.equal(sha(evRaw),EVIDENCE_SHA);
 const mRaw=readFileSync(manifestPath),m=JSON.parse(mRaw),dRaw=readFileSync(palettePath),d=JSON.parse(dRaw);
 assert.equal(m.schema,'BFL-broad-tail-census/1');assert.equal(d.schema,'BFL-distinct-palette/1');assert.equal(d.manifestSha256,sha(mRaw));assert.equal(d.frozenSha256,sha(raw));assert.equal(d.evidenceSha256,EVIDENCE_SHA);
 assert.ok(d.openingSha256?.length===2&&d.openingWords?.length);
 const a=d.arms.find(a=>a.mode===policy),allowed=new Set(a.allowed),strategy=d.strategy??'frequency';
 assert.ok(['frequency','structure-aware'].includes(strategy));
 if(strategy==='structure-aware')assert.equal(a.strategy,strategy);
 assert.equal(allowed.size,a.allowed.length);assert.equal(allowed.size+Object.keys(a.rejected).length,d.inputWords);
 for(const [w,entry] of Object.entries(a.rejected)){assert.ok(!allowed.has(w));assert.ok(entry.with===null||allowed.has(entry.with));}
 const full=pairGraph(graph),anchors=expandAnchors(tokenSet(lex,255),pack,'troponym'),scores=new Map([...frequencyScores(ev)].filter(([w])=>allowed.has(w))),syllables=syllableScores(ev),groups=[...m.groups,...d.newGroups];
 mkdirSync(out,{recursive:true});const results=[];
 for(const [mode,id] of Object.entries(IDS)){
  if(variant!=='ordinary'&&mode!=='four-of-ten')continue;
  const pRaw=readFileSync(join(openingDir,id+'.genome.json')),p=JSON.parse(pRaw);assert.ok(d.openingSha256.includes(sha(pRaw)));assert.equal(compileGenome(p).id,id);
  const {parent,receipts}=filterOpenings(p.resources,allowed);
  const coverage=receipts.filter(r=>r.after.some(x=>x!=='0')).length;
  for(const [cap,floor] of [[6,250],[5,253]]){
   const u=projectedMass(full,groups,anchors,scores,syllables,cap,floor,{maxGroups:32,retainLanguages:true});
   const base={policy,strategy,variant,mode,cap,floor,parentId:id,openingCoverage:coverage,openingReceipts:receipts,anchoredPairs:String(u.A),fullPairs:String(u.F)};
   if(!coverage||!u.A||!u.F){results.push({...base,status:'capacity-infeasible'});continue;}
   try{
    let built=materializeProjected(parent,u,mode,{limits:XL_RESOURCE_LIMITS});
    if(!built.resource){const {resource,total,...receipt}=built;results.push({...base,status:'representation-refused',...receipt});continue;}
    if(variant==='triple-cycle'){
     const commandGroups=d.newGroups.filter(g=>g.id.endsWith('-command')),nonCommand=[...m.groups,...d.newGroups.filter(g=>!g.id.endsWith('-command'))];
     const empty={start:'r',nodes:{r:{accept:false,edges:[]}}};
     const command=projectedMass(empty,commandGroups,anchors,scores,syllables,cap,floor,{maxGroups:32,retainLanguages:true});
     const forbidden=projectedMass(full,nonCommand,anchors,scores,syllables,cap,floor,{maxGroups:32,retainLanguages:true});
     const next=buildTripleCycle(built,exclusiveEvents(command,forbidden,u),anchors,scores,syllables,cap,floor);
     const {resource:oldResource,total:oldTotal,...oldReceipt}=built;
     built={...oldReceipt,...next};
    }else if(variant!=='ordinary'){
     const eventGroups=d.newGroups.filter(g=>g.id.endsWith('-past-event')),blockedGroups=[...m.groups,...d.newGroups.filter(g=>!g.id.endsWith('-past-event'))];
     const empty={start:'r',nodes:{r:{accept:false,edges:[]}}};
     const event=projectedMass(empty,eventGroups,anchors,scores,syllables,cap,floor,{maxGroups:32,retainLanguages:true});
     const blocked=projectedMass(full,blockedGroups,anchors,scores,syllables,cap,floor,{maxGroups:32,retainLanguages:true});
     const only=exclusiveEvents(event,blocked,u),restricted=reserveEventSlot(built,only);
     const {resource:oldResource,total:oldTotal,...oldReceipt}=built;
     built={...oldReceipt,...restricted};
     if(built.resource&&variant==='event-command-quota'){
      const commandGroups=d.newGroups.filter(g=>g.id.endsWith('-command')),nonCommand=[...m.groups,...d.newGroups.filter(g=>!g.id.endsWith('-command'))];
      const command=projectedMass(empty,commandGroups,anchors,scores,syllables,cap,floor,{maxGroups:32,retainLanguages:true});
      const forbidden=projectedMass(full,nonCommand,anchors,scores,syllables,cap,floor,{maxGroups:32,retainLanguages:true});
      const commands=exclusiveEvents(command,forbidden,u),next=reserveCommandSlot(built,commands);
      const {resource:eventResource,total:eventTotal,...eventReceipt}=built;
      built={...eventReceipt,...next};
     }
    }
    const {resource,total,...receipt}=built;
    if(!resource){results.push({...base,status:'representation-refused',...receipt});continue;}
    const {genome,...q}=qualify(resource,total,policy,mode,allowed,anchors,scores,syllables,cap,floor,d.newGroups,variant);
    writeFileSync(join(out,q.id+'.genome.json'),JSON.stringify(genome)+'\n',{flag:'wx'});
    results.push({...base,status:'qualified',...receipt,...q});
   }catch(e){results.push({...base,status:'rejected',error:String(e.stack??e).slice(0,3000)});}
  }
 }
 const report={schema:DOMAIN,paletteSha256:sha(dRaw),manifestSha256:sha(mRaw),policy,strategy,variant,roleCoverage:a.roleCoverage??null,openingSlotCoverage:a.openingSlotCoverage??null,results,selectedModel:null,finalModelEligible:false,humanMemorabilityMeasured:false,limitations:'All encoded words pass the global lexical proxy; missing evidence may remove cast aliases and scene branches. Group memberships overlap and are not exclusive parse labels. No context-level synonym, dialect, narrative or human recall claim.'};
 writeFileSync(join(out,'report.json'),JSON.stringify(report,null,2)+'\n',{flag:'wx'});
 console.log(JSON.stringify({...report,results:results.map(({certificate,witnesses,...r})=>r)},null,2));
 assert.ok(results.every(r=>r.status!=='rejected'),'Inspect rejected whole-story arms');
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href)main();
