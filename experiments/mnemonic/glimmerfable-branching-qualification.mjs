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
import {syllableScores,resourceSize} from './glimmerfable-syllable-budget.mjs';
import {BASE_ID,minimumSchedule} from './checksum-width-ablation.mjs';
import {projectedMass} from './glimmerfable-broad-tail-census.mjs';
import {buildBranching,inspectBranching,splitEventComponents,TARGET_WORDS} from './glimmerfable-branching-fragments.mjs';
import {namedSubjectSyllables,auditComponent} from './glimmerfable-named-subjects.mjs';
import {restorePrefixDisjointPairs} from './glimmerfable-prefix-disjoint-pairs.mjs';
import {gapReceipt} from './glimmerfable-capacity-gap.mjs';
import {vocabularyBound} from './glimmerfable-described-commands.mjs';
import {diverseLanguage,auditDiversePath,schedulePreserved} from './glimmerfable-diverse-language.mjs';
import {openingLabels,identifyOpening,universeOpeningReceipt} from './glimmerfable-opening-universe-audit.mjs';
import {structuralReceipt,structuralFamily,FAMILIES} from './glimmerfable-structural-capacity.mjs';
import {inspectDebt} from './glimmerfable-branching-debt.mjs';
import {inspectSceneEvent} from './glimmerfable-scene-fragments.mjs';
import {materializeProjected} from './glimmerfable-direct-tail-materialization.mjs';
import {wordMachine,proveSegmentation} from './stateful-segmentation-proof.mjs';
import {createStatefulWordLayout} from './stateful-word-layout.mjs';
import {counts,traceFor} from './glimmerfable-bass-ben-stories.mjs';
const sha=x=>createHash('sha256').update(x).digest('hex');
const DOMAIN='BFL-glimmerfable-entropy-branching/1';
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
function qualify(resource,total,policy,mode,allowed,anchors,scores,syllables,cap,floor,groups,connectors,mixed,markers,gate,universe,namedSubjects,requireDiversity=false){
 const schedule=minimumSchedule(w=>total[w]??0n,16);
 const genome=makeFixedSeed({source:{...makeSeed(),schema:XL_SCHEMA,resources:resource},checkBytes:2,placement:'prefix',multiplier:17,spread:true,literalCapacity:true});
 const c=compileGenome(genome),cert=verifyConstruction(genome),proof=proveSegmentation(wordMachine(resource));
 assert.equal(cert.status,'construction-verified');assert.equal(cert.checksumBits,16);
 assert.deepEqual(cert.sizes.map(s=>s.maxWords),schedule);assert.equal(proof.status,'unambiguous');
 const vocabulary=new Set(resource.sentences.flatMap(s=>[...graphWords(s.graph)]));
 assert.ok([...vocabulary].every(w=>allowed.has(w)));
 const layout=createStatefulWordLayout(genome),trace=traceFor(resource),witnesses=[],openingForms={},groupHits=Object.fromEntries(groups.map(g=>[g.id,0]));
 const memberships=groups.map(g=>({id:g.id,first:new Set(g.first),second:new Set(g.second)}));
 let canonical=0,wordsOnly=0,tailClauses=0;const structurePatterns={},widthCounts={},eventComponentPatterns={},familyCounts={},emittedFamilyPatterns={},emittedFragmentCounts={},emittedUniverse={},emittedNamedSubjects=Object.fromEntries([32,33].map(size=>[size,Object.fromEntries(universe.characters.map(id=>[id,0]))])),groundingDebt={borrowed:0,repaid:0,ungrounded:0};
 for(const size of SIZES){
  const fixtures=['00'.repeat(size),'ff'.repeat(size),...Array.from({length:size<=33?64:1},(_,i)=>Array.from({length:Math.ceil(size/32)},(_,j)=>sha(DOMAIN+':'+size+':'+i+':'+j)).join('').slice(0,size*2))];
  for(const [index,payload] of fixtures.entries()){
   const e=c.run('encode',[payload]).value;assert.equal(e.tag,'some');const path=trace(e.value);assert.ok(path);
   if(requireDiversity)auditDiversePath(path);
   assert.deepEqual(c.run('encode',[payload]).value,e,'Non-deterministic entropy mapping');
   assert.equal(e.value.split(' ').length,schedule[SIZES.indexOf(size)]);assert.deepEqual(c.run('decode',[e.value]).value,{tag:'some',value:payload});canonical++;
   const [op,...tails]=e.value.slice(0,-1).toLowerCase().split('. ').map(s=>s.split(' '));
   assert.ok([2,3].includes(op.length));assert.ok(op.every(w=>allowed.has(w)));
   assert.ok(tails.every(ws=>ws.every(w=>allowed.has(w))));
   const pattern=inspectBranching(path,[op,...tails],anchors,connectors,{mixed,markers,gate});
   if(gate&&size<=33){const debt=inspectDebt(path,tails,anchors,gate);for(const k of Object.keys(debt))groundingDebt[k]+=debt[k];}
   for(const [i,ws] of tails.entries()){
    const scene=path[i+1]==='branching-scene-events',actor=path[i+1]==='branching-described-actor-events'&&ws.length===3,event=scene||path[i+1]==='branching-events';
    const clause=scene?inspectSceneEvent(ws,markers,anchors).event:ws;
    if(scene){auditComponent(ws.slice(0,1),false,scores,syllables,floor,namedSubjects);assert.ok(auditComponent(ws.slice(1,3),false,scores,syllables,floor,namedSubjects)<=cap);}
    if(event)for(const w of clause.filter(w=>connectors.includes(w)))auditComponent([w],false,scores,syllables,floor,namedSubjects);
    const components=event&&mixed?splitEventComponents(clause,connectors):event?Array.from({length:(clause.length+1)/4},(_,j)=>clause.slice(j*4,j*4+3)):[clause];
    if(size<=33){const family=path[i+1]==='branching-described-commands'?'described-command':scene?'scene-event':actor?'described-actor-event':event?'event':'grounded-pair';familyCounts[family]=(familyCounts[family]??0)+1;}
    for(const component of components)assert.ok(auditComponent(component,event,scores,syllables,floor,namedSubjects)<=cap+(component.length===3?2:0));
    if(size<=33&&event){const key=components.map(c=>c.length).join('+');eventComponentPatterns[key]=(eventComponentPatterns[key]??0)+1;
     const histogram=emittedNamedSubjects[size]??=Object.fromEntries(universe.characters.map(id=>[id,0]));
     for(const component of components){const id=universe.aliases.get(component[0]);if(id)histogram[id]++;}
    }
   }
   if(size<=33){
    const result=layout.inspect(e.value.replaceAll('.',''));assert.equal(result.status,'unique-payload');assert.equal(result.parseCount,1);assert.equal(result.payload,payload);wordsOnly++;
    const histogram=structurePatterns[size]??={};histogram[pattern]=(histogram[pattern]??0)+1;
    const present=new Set(path.slice(1).map((id,i)=>structuralFamily(id,1,tails[i].length))),familyKey=FAMILIES.filter(f=>present.has(f)).join('+')||'opening-only';
    const families=emittedFamilyPatterns[size]??={};families[familyKey]=(families[familyKey]??0)+1;
    const fragmentCounts=emittedFragmentCounts[size]??={};fragmentCounts[tails.length]=(fragmentCounts[tails.length]??0)+1;
    for(const ws of [op,...tails])widthCounts[ws.length]=(widthCounts[ws.length]??0)+1;
    const role=identifyOpening(path[0],op,universe);
    const roles=emittedUniverse[size]??={characters:{},settings:{},unknownCharacter:0,unassignedSetting:0};
    if(role.character)roles.characters[role.character]=(roles.characters[role.character]??0)+1;else roles.unknownCharacter++;
    if(role.setting)roles.settings[role.setting]=(roles.settings[role.setting]??0)+1;else roles.unassignedSetting++;
    const key=path[0]+':'+op.length;openingForms[key]=(openingForms[key]??0)+1;
    for(const ws of tails){tailClauses++;if(ws.length===2)for(const g of memberships)if(g.first.has(ws[0])&&g.second.has(ws[1]))groupHits[g.id]++;}
    if(index>=2)witnesses.push({size,index:index-2,text:e.value,textSha256:sha(e.value),opening:path[0]});
   }
  }
 }
 return {genome,id:c.id,certificate:cert,proof,schedule,vocabulary:vocabulary.size,canonical,wordsOnly,openingForms,tailClauses,structurePatterns,widthCounts,eventComponentPatterns,familyCounts,emittedFamilyPatterns,emittedFragmentCounts,emittedUniverse,emittedNamedSubjects,groundingDebt,groupHits,witnesses};
}
function main(){
 const [frozenPath,lexPath,anchorPath,evidencePath,manifestPath,palettePath,openingDir,out,policy,variant='triple-components']=process.argv.slice(2);assert.ok(out&&['exact','near-phone'].includes(policy)&&['triple-components','mixed-components','scene-components','scene-palette-control','command-components','command-portfolio','adaptive-portfolio','target-adaptive-portfolio','actor-adaptive-portfolio','actor-adaptive-pair-only-portfolio'].includes(variant));
 const mixed=variant!=='triple-components',scene=['scene-components','command-components','command-portfolio','adaptive-portfolio','target-adaptive-portfolio','actor-adaptive-portfolio','actor-adaptive-pair-only-portfolio'].includes(variant),scenePalette=scene||variant==='scene-palette-control',command=['command-components','command-portfolio','adaptive-portfolio','target-adaptive-portfolio','actor-adaptive-portfolio','actor-adaptive-pair-only-portfolio'].includes(variant),adaptive=['adaptive-portfolio','target-adaptive-portfolio','actor-adaptive-portfolio','actor-adaptive-pair-only-portfolio'].includes(variant),targetAdaptive=['target-adaptive-portfolio','actor-adaptive-portfolio','actor-adaptive-pair-only-portfolio'].includes(variant),actorEvents=['actor-adaptive-portfolio','actor-adaptive-pair-only-portfolio'].includes(variant);
 const raw=readFileSync(frozenPath),frozen=JSON.parse(raw),graph=frozen.resources.sentences[0].graph;assert.equal(compileGenome(frozen).id,BASE_ID);
 const lex=JSON.parse(readFileSync(lexPath)),pack=JSON.parse(readFileSync(anchorPath));validateLexicon(lex,graph);validateActionAnchors(pack,graph);assert.equal(pack.baseSha256,sha(raw));
 const evRaw=readFileSync(evidencePath),ev=JSON.parse(evRaw);assert.equal(sha(evRaw),EVIDENCE_SHA);
 const mRaw=readFileSync(manifestPath),m=JSON.parse(mRaw),dRaw=readFileSync(palettePath),d=JSON.parse(dRaw);
 assert.equal(m.schema,'BFL-broad-tail-census/1');assert.equal(d.schema,'BFL-distinct-palette/1');assert.equal(d.manifestSha256,sha(mRaw));assert.equal(d.frozenSha256,sha(raw));assert.equal(d.evidenceSha256,EVIDENCE_SHA);
 assert.ok(d.openingSha256?.length===2&&d.openingWords?.length);
 assert.equal(d.sensePolicy,'all-attested');
 if(scenePalette)assert.equal(d.sceneMarkerPolicy,'screened-prepositions-v1');
  if(variant==='actor-adaptive-pair-only-portfolio'){
   assert.equal(d.candidateRankingControl,'pair-only');
   assert.equal(d.candidateRankingGuard,'four-dimensional');
  }
  if(variant==='actor-adaptive-portfolio'){
   assert.equal(d.candidateRankingControl,'four-dimensional');
   assert.equal(d.candidateRankingGuard,'four-dimensional');
  }
 const a=d.arms.find(a=>a.mode===policy),allowed=new Set(a.allowed),strategy=d.strategy??'frequency';
 assert.ok(['frequency','structure-aware','conflict-portfolio'].includes(strategy));
 if(strategy!=='frequency')assert.equal(a.strategy,strategy);
 if(['command-portfolio','adaptive-portfolio','target-adaptive-portfolio','actor-adaptive-portfolio','actor-adaptive-pair-only-portfolio'].includes(variant))assert.equal(strategy,'conflict-portfolio');
 if(strategy==='conflict-portfolio')assert.ok(a.portfolio&&allowed.size>=a.portfolio.baselineWords);
 assert.equal(allowed.size,a.allowed.length);assert.equal(allowed.size+Object.keys(a.rejected).length,d.inputWords);
 for(const [w,entry] of Object.entries(a.rejected)){assert.ok(!allowed.has(w));assert.ok(entry.with===null||allowed.has(entry.with));}
 const paletteBounds=[vocabularyBound(allowed.size,16,256,21),vocabularyBound(allowed.size,16,264,22)];
 const full=pairGraph(graph),anchors=expandAnchors(tokenSet(lex,255),pack,'troponym'),scores=new Map([...frequencyScores(ev)].filter(([w])=>allowed.has(w))),syllables=syllableScores(ev),groups=[...m.groups,...d.newGroups];
 const universeInputs=['bass-ben-universe-inventory-v1.json','bass-ben-universe-scenes-v1.json','bass-ben-compact-scene-captions-v1.json'].map(name=>({name,raw:readFileSync(new URL('./'+name,import.meta.url))}));
 const universe=openingLabels(...universeInputs.map(x=>JSON.parse(x.raw)));
 const namedSubjects=namedSubjectSyllables(d,a,universe.aliases);
 const universeSources=universeInputs.map(x=>({name:x.name,sha256:sha(x.raw)}));
 mkdirSync(out,{recursive:true});const results=[];
 for(const [mode,id] of Object.entries(IDS)){
  if(mode!=='four-of-ten')continue;
  const pRaw=readFileSync(join(openingDir,id+'.genome.json')),p=JSON.parse(pRaw);assert.ok(d.openingSha256.includes(sha(pRaw)));assert.equal(compileGenome(p).id,id);
  const {parent,receipts}=filterOpenings(p.resources,allowed);
  const coverage=receipts.filter(r=>r.after.some(x=>x!=='0')).length;
  for(const [cap,floor] of [[6,250],[5,253]]){
   const u=projectedMass(full,groups,anchors,scores,syllables,cap,floor,{maxGroups:32,retainLanguages:true});
   const base={policy,strategy,variant,candidateRankingControl:d.candidateRankingControl??null,candidateRankingGuard:d.candidateRankingGuard??null,mode,cap,floor,parentId:id,openingCoverage:coverage,openingReceipts:receipts,anchoredPairs:String(u.A),fullPairs:String(u.F)};
   if(!coverage||!u.A||!u.F){results.push({...base,status:'capacity-infeasible'});continue;}
   let structuralMass=null,openingUniverse=null,capacityGap=null;
   try{
    let built=materializeProjected(parent,u,mode,{limits:XL_RESOURCE_LIMITS});
    if(!built.resource){const {resource,total,...receipt}=built;results.push({...base,status:'representation-refused',...receipt});continue;}
    const sceneGroups=m.groups.filter(g=>g.id==='broad-adjectival-plural');
    assert.equal(sceneGroups.length,1);
    const sceneProjection=scene?(markers,connectors)=>{
     const reserved=new Set([...markers,...connectors]),filtered=new Map([...scores].filter(([w])=>!reserved.has(w)));
     return projectedMass({start:'r',nodes:{r:{accept:false,edges:[]}}},sceneGroups,anchors,filtered,syllables,cap,floor,{retainLanguages:true});
    }:null;
    const commandProjection=command?()=>{
     const empty={start:'r',nodes:{r:{accept:false,edges:[]}}};
     const commands=d.newGroups.filter(g=>g.id==='concrete-object-command');
     assert.equal(commands.length,1);
     return {commands:projectedMass(empty,commands,anchors,scores,syllables,cap,floor,{retainLanguages:true}),descriptions:projectedMass(empty,sceneGroups,anchors,scores,syllables,cap,floor,{retainLanguages:true})};
    }:null;
    const actorProjection=actorEvents?()=>{
     const empty={start:'r',nodes:{r:{accept:false,edges:[]}}};
     const actions=d.newGroups.filter(g=>g.id==='animate-past-event');
     assert.equal(actions.length,1);
     return {descriptions:projectedMass(empty,sceneGroups,anchors,scores,syllables,cap,floor,{retainLanguages:true}),actions:projectedMass(empty,actions,anchors,scores,syllables,cap,floor,{retainLanguages:true})};
    }:null;
    const next=buildBranching(built,allowed,anchors,scores,syllables,cap,floor,{mixed,sceneProjection,commandProjection,adaptive,targetAdaptive,namedSubjects,actorProjection});
    if(!next.resource){results.push({...base,status:'representation-refused',...next});continue;}
    const {resource,total,patterns,...receipt}=next;
    capacityGap=gapReceipt(resource,total,u.F);
    // Report target-width mass even if the encoder needs a longer schedule.
    const predicted=minimumSchedule(w=>total[w]??0n,16);
    structuralMass=structuralReceipt(resource,total,[21,22,...predicted.slice(0,2).filter(w=>w<=64)]);
    openingUniverse=universeOpeningReceipt(resource,total,[21,22,...predicted.slice(0,2).filter(w=>w<=64)],universe);
    const {genome,...q}=qualify(resource,total,policy,mode,allowed,anchors,scores,syllables,cap,floor,d.newGroups,receipt.connectors,mixed,receipt.markers,receipt.gate,universe,namedSubjects);
    const primary=q.schedule.slice(0,2);
    writeFileSync(join(out,q.id+'.genome.json'),JSON.stringify(genome)+'\n',{flag:'wx'});
    const record={...base,status:'qualified',...receipt,...q,structuralMass,openingUniverse,capacityGap,vocabularyBounds:[vocabularyBound(q.vocabulary,16,256,21),vocabularyBound(q.vocabulary,16,264,22)],targetMet:primary[0]<=TARGET_WORDS&&primary[1]<=TARGET_WORDS+1,primaryWidthPatternCounts:primary.map(w=>String(patterns[w]))};
    results.push(record);
    // Matched language superset: keep the same gate and all original
    // event choices; restore prefix-disjoint grounded pairs in the actor
    // resource. The separate diversity product remains on the control.
    if(actorEvents){
     try{
      const actor=resource.sentences.find(s=>s.id==='branching-described-actor-events');
      assert.ok(actor);
      const global=built.resource.sentences.filter(s=>built.membership.global.includes(s.id)).map(s=>s.graph);
      const {graph:restored,...construction}=restorePrefixDisjointPairs(actor.graph,global);
      record.prefixRestoration={...construction,status:'representation-refused'};
      if(restored){
       const expanded={...resource,sentences:resource.sentences.map(s=>s.id===actor.id?{...s,graph:restored}:s)};
       const size=resourceSize(expanded);
       if(size.tokenOccurrences>XL_RESOURCE_LIMITS.tokenOccurrences||size.jsonChars>XL_RESOURCE_LIMITS.jsonChars){
        record.prefixRestoration={...construction,status:'representation-refused',reason:'expanded-story-resource-budget',size};
       }else{
        const expandedTotal=counts(expanded,512),schedule=minimumSchedule(w=>expandedTotal[w]??0n,16);
        assert.ok(expandedTotal.every((n,w)=>n>=total[w]));
        assert.ok(schedule.every((w,i)=>w<=q.schedule[i]));
        const widths=[21,22,...schedule.slice(0,2).filter(w=>w<=64)];
        record.prefixRestoration={...construction,status:'capacity-expanded',size,schedule,capacities:[...new Set(widths)].map(w=>({words:w,original:String(total[w]),expanded:String(expandedTotal[w])}))};
        // Transition IDs and grounding obligations are unchanged.
        const {genome:expandedGenome,...eq}=qualify(expanded,expandedTotal,policy,mode,allowed,anchors,scores,syllables,cap,floor,d.newGroups,receipt.connectors,mixed,receipt.markers,receipt.gate,universe,namedSubjects);
        assert.notEqual(eq.id,q.id);
        assert.deepEqual(eq.schedule,schedule);
        writeFileSync(join(out,eq.id+'.genome.json'),JSON.stringify(expandedGenome)+'\n',{flag:'wx'});
        record.prefixRestoration={...record.prefixRestoration,status:'qualified',...eq,structuralMass:structuralReceipt(expanded,expandedTotal,widths),openingUniverse:universeOpeningReceipt(expanded,expandedTotal,widths,universe),capacityGap:gapReceipt(expanded,expandedTotal,u.F)};
       }
      }
     }catch(e){record.prefixRestoration={...record.prefixRestoration,status:'rejected',error:String(e.stack??e).slice(0,3000)};}
    }
    // Only the strongest adaptive comparator gets the diversity frontier.
    // Keep the original result and only qualify a new candidate if every
    // existing payload size can retain its exact word count.
    if(targetAdaptive){
     try{
      const subset=diverseLanguage(resource),{resource:restricted,...construction}=subset;
      record.diversity={...construction,status:'representation-refused'};
      if(restricted){
       const restrictedTotal=counts(restricted,512);
       assert.ok(restrictedTotal.every((n,w)=>n<=total[w]));
       for(const row of structuralMass)assert.equal(String(restrictedTotal[row.words]),row.diverse);
       const preserved=schedulePreserved(restrictedTotal,SIZES,q.schedule);
       record.diversity={...construction,status:preserved?'capacity-preserved':'capacity-tradeoff',schedulePreserved:preserved,capacities:[21,22,...q.schedule].filter((w,i,a)=>a.indexOf(w)===i).map(w=>({words:w,original:String(total[w]??0n),restricted:String(restrictedTotal[w]??0n)}))};
       if(preserved){
        const restrictedAudit=structuralReceipt(restricted,restrictedTotal,[21,22,...primary.filter(w=>w<=64)]);
        assert.ok(restrictedAudit.every(row=>row.total===row.diverse));
        const {genome:diverseGenome,...dq}=qualify(restricted,restrictedTotal,policy,mode,allowed,anchors,scores,syllables,cap,floor,d.newGroups,receipt.connectors,mixed,receipt.markers,receipt.gate,universe,namedSubjects,true);
        assert.deepEqual(dq.schedule,q.schedule);
        assert.notEqual(dq.id,q.id);
        writeFileSync(join(out,dq.id+'.genome.json'),JSON.stringify(diverseGenome)+'\n',{flag:'wx'});
        record.diversity={...record.diversity,status:'qualified',...dq,structuralMass:restrictedAudit,openingUniverse:universeOpeningReceipt(restricted,restrictedTotal,[21,22,...primary.filter(w=>w<=64)],universe)};
       }
      }
     }catch(e){record.diversity={...record.diversity,status:'rejected',error:String(e.stack??e).slice(0,3000)};}
    }
   }catch(e){results.push({...base,status:'rejected',structuralMass,openingUniverse,capacityGap,error:String(e.stack??e).slice(0,3000)});}
  }
 }
 const report={schema:DOMAIN,paletteSha256:sha(dRaw),manifestSha256:sha(mRaw),candidateRankingControl:d.candidateRankingControl??null,candidateRankingGuard:d.candidateRankingGuard??null,paletteInputs:{evidenceSha256:d.evidenceSha256,manifestSha256:d.manifestSha256,frozenSha256:d.frozenSha256,rolePolicySha256:d.rolePolicySha256,scenePolicySha256:d.scenePolicySha256,openingSha256:d.openingSha256,wordnetVersion:d.wordnetVersion,inputWords:d.inputWords},policy,strategy,variant,targetWords:TARGET_WORDS,namedSubjectPolicy:'screened-character-root-only-v1',namedSubjectSyllables:Object.fromEntries(namedSubjects),universeSources,aliasPolicy:d.aliasPolicy??null,aliasPronunciationEvidence:d.aliasPronunciationEvidence??null,aliasEvidence:a.aliasEvidence??null,paletteBounds,portfolio:a.portfolio??null,roleCoverage:a.roleCoverage??null,openingSlotCoverage:a.openingSlotCoverage??null,results,selectedModel:null,finalModelEligible:false,humanMemorabilityMeasured:false,limitations:'Deterministic mixed-width rank space; 21/22 is a target, not a guaranteed schedule. All tokens are screened; lexical evidence and contextual review remain incomplete. Width patterns are theoretical accepted patterns and sampled emitted patterns, not proof every pattern appears in the checksum-constrained image.'};
 writeFileSync(join(out,'report.json'),JSON.stringify(report,null,2)+'\n',{flag:'wx'});
 console.log(JSON.stringify({...report,results:results.map(({certificate,witnesses,...r})=>{for(const k of ['diversity','prefixRestoration'])if(r[k]){const {certificate:dc,witnesses:dw,...summary}=r[k];r[k]=summary;}return r;})},null,2));
 assert.ok(results.every(r=>r.status!=='rejected'&&r.diversity?.status!=='rejected'&&r.prefixRestoration?.status!=='rejected'),'Inspect rejected whole-story arms');
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href)main();
