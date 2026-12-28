// Read-only analysis of a completed matched-search artifact. Never select a model.
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {readFileSync,mkdirSync,writeFileSync} from 'node:fs';
import {join} from 'node:path';
import {canonicalJSON} from './functional-ir.mjs';
import {makePublicFixtures,ALL_GOALS} from './matched-fitness-search.mjs';
const hash=x=>createHash('sha256').update(x).digest('hex');
const pins={
 compactId:'b1ad50b6012e86e34be2640263f71c61072343097f49f2694a95c284a7f5b117',
 controlId:'d8aea10c8e67c51ca2d93856163b9d1270f8feb7618b03d13b8765cd726d8881',
 evidenceSha256:{pronunciation:'e266fd49b9ad950ba36190d06ec13a62c607e36890b08b5a700af2facdb53577',embeddings:'c74dee8a22a088143b5ef6b623a688e152b6f9c17c2fc06075266f8fd75ef435',vocabulary:'02f55e5c7a4198bf8d10770102eb1478b5d80690f4c145b82a10b9d9e7d35a4a'},
 labelsSha256:'80a1fc51b252c3ff3ee3f104ab44418d3e1d4d3a2b76f92f2126dc8851daadd2'
};
const caps=[{size:32,maxWords:23},{size:33,maxWords:24},{size:256,maxWords:163},{size:264,maxWords:168}];
const basePolicies=['random-type','homophone-directed'];
const profiles={'directed-pruning':[0x4d463401,0x4d463402],'directed-replication':Array.from({length:6},(_,i)=>0x4d463501+i),'weighted-pruning':Array.from({length:4},(_,i)=>0x4d463601+i),'semantic-floor':Array.from({length:4},(_,i)=>0x4d463701+i),'local-semantic-pruning':Array.from({length:4},(_,i)=>0x4d463801+i)};
const policiesFor=profile=>profile==='local-semantic-pruning'?['homophone-weighted','local-random','local-semantic']:profile==='semantic-floor'?['weighted-unconstrained','weighted-semantic-floor']:profile==='weighted-pruning'?[...basePolicies,'homophone-weighted']:basePolicies;
const FLOOR_EPSILON=1e-12;
export function passesSemanticFloor(delta){
 return [32,33].map(w=>{const v=delta[w]?.semanticDistinctiveness;assert.ok(Number.isFinite(v)&&v>=-1&&v<=1,'invalid semantic delta');return v>=-FLOOR_EPSILON;}).every(Boolean);
}
export function floorDiagnostics(attempts,finalists){
 const nonIncumbent=finalists.filter(f=>f.id!==pins.compactId);
 const rejected=attempts.filter(a=>a.status==='rejected'),floorRejected=rejected.filter(a=>a.reason==='selection semantic floor');
 const selectionPass=nonIncumbent.filter(f=>passesSemanticFloor(f.selectionDeltaByWidth));
 const holdoutPass=nonIncumbent.filter(f=>passesSemanticFloor(f.delta));
 return {floorRejected:floorRejected.length,otherRejected:rejected.length-floorRejected.length,selectedSlots:finalists.length,incumbentSlots:finalists.length-nonIncumbent.length,nonIncumbentSlots:nonIncumbent.length,selectionPassSlots:selectionPass.length,holdoutPassSlots:holdoutPass.length,selectionToHoldoutPassSlots:selectionPass.filter(f=>passesSemanticFloor(f.delta)).length,holdoutPassFraction:nonIncumbent.length?holdoutPass.length/nonIncumbent.length:null};
}
const outcomes=['qualified','duplicate','rejected'];
const counts=attempts=>Object.fromEntries(outcomes.map(status=>[status,attempts.filter(a=>a.status===status).length]));
// Local proposal records describe one edited edge, not globally removed types.
export function validateLocalDescriptor(p,policy){
 assert.ok(['local-random','local-semantic'].includes(policy));
 assert.equal(p.scope,'local-edge');
 if(p.status==='no-eligible-type')return;
 assert.equal(p.status,'proposed');
 assert.ok(typeof p.word==='string'&&p.word.length&&typeof p.partner==='string'&&p.partner.length&&p.word!==p.partner);
 assert.ok(Number.isSafeInteger(p.sentence)&&p.sentence>=0&&typeof p.node==='string'&&p.node.length&&Number.isSafeInteger(p.index)&&p.index>=0);
 assert.equal(p.edgeCount,1);assert.ok(Number.isSafeInteger(p.wordsBefore)&&p.wordsBefore>=2);assert.equal(p.wordsAfter,p.wordsBefore-1);
 assert.equal(p.sampledPairs,16);assert.ok(Number.isInteger(p.knownPairs)&&p.knownPairs>=0&&p.knownPairs<=16);
 assert.ok(p.selectedCosine===null||(Number.isFinite(p.selectedCosine)&&p.selectedCosine>=0&&p.selectedCosine<=1));
 if(p.selectedCosine!==null)assert.ok(p.knownPairs>0);
 if(p.knownPairs===16)assert.notEqual(p.selectedCosine,null);
 assert.equal(p.selectedWeight,policy==='local-semantic'?1+Math.floor(100*(p.selectedCosine??0)**2):1);
}
export function localProposalDiagnostics(attempts,policy){
 const pruning=attempts.filter(x=>x.operator==='pruning');
 for(const x of pruning)validateLocalDescriptor(x.proposal,policy);
 const proposed=pruning.map(x=>x.proposal).filter(p=>p.status==='proposed'),known=proposed.filter(p=>p.selectedCosine!==null);
 const cosine=known.map(p=>p.selectedCosine);
 return {proposed:proposed.length,distinctEdges:new Set(proposed.map(p=>JSON.stringify([p.sentence,p.node,p.index]))).size,distinctEdgeWords:new Set(proposed.map(p=>JSON.stringify([p.sentence,p.node,p.index,p.word]))).size,knownSelectedPairs:known.length,unknownSelectedPairs:proposed.length-known.length,meanSelectedCosine:cosine.length?mean(cosine):null,totalSampledPairs:proposed.reduce((n,p)=>n+p.sampledPairs,0),totalKnownPairs:proposed.reduce((n,p)=>n+p.knownPairs,0)};
}
export function proposalDiagnostics(attempts){
 const pruning=attempts.filter(x=>x.operator==='pruning'),targets=new Map();let noTarget=0;
 for(const x of pruning){
  const p=x.proposal;
  assert.ok(p&&['proposed','no-eligible-type'].includes(p.status),'invalid pruning descriptor');
  if(p.status==='no-eligible-type'){noTarget++;continue;}
  assert.ok(typeof p.word==='string'&&p.word.length>0&&Number.isSafeInteger(p.edgeCount)&&p.edgeCount>0&&(p.scope==='local-edge'||(Number.isSafeInteger(p.homophonePartners)&&p.homophonePartners>=0)));
  targets.set(p.word,(targets.get(p.word)??0)+1);
 }
 return {attempts:attempts.length,allOutcomes:counts(attempts),pruningAttempts:pruning.length,pruningOutcomes:counts(pruning),noTarget,distinctTargets:targets.size,targetCounts:[...targets].sort(([a],[b])=>a.localeCompare(b)).map(([word,count])=>({word,count}))};
}
export const metrics=[...ALL_GOALS,'vocabularyHomophoneFraction','withinStoryNearPhoneFraction','crossClauseRepeatFraction','pronunciationCoverage','semanticTokenCoverage','alternativeCoverage','completeSlotCoverage','fixedSlotFraction','unparsedFraction'];
const widths=[32,33],mean=x=>{assert.ok(x.length);return x.reduce((a,b)=>a+b,0)/x.length;};
const validId=x=>typeof x==='string'&&/^[a-f0-9]{64}$/.test(x);
const score=(r,w,k,n)=>{const s=r.bySize?.[w];assert.equal(s?.stories,n);assert.ok(Number.isFinite(s[k])&&s[k]>=0&&s[k]<=1,'invalid metric '+k);return s[k];};
const widthMap=fn=>Object.fromEntries(widths.map(w=>[w,Object.fromEntries(metrics.map(k=>[k,fn(w,k)]))]));
export function summarize(report,readLock,readGenome){
 assert.equal(report.schema,'BFL-matched-fitness-ablation/1');
 const seeds=profiles[report.profile];assert.ok(seeds,'unsupported profile');
 const policies=policiesFor(report.profile);
 const floor=report.profile==='semantic-floor',local=report.profile==='local-semantic-pruning',generations=floor?4:3,selectionPerSize=(floor||local)?32:16,holdoutPerSize=(floor||local)?64:32;
 assert.deepEqual(report.config,{seeds,generations,selectionPerSize,holdoutPerSize,policies,retainIncumbent:true});
 for(const [k,v] of Object.entries(pins))assert.deepEqual(report.source[k],v,k);
 assert.deepEqual(report.source.caps,caps);
 assert.equal(report.source.sourceRun,51981473040);
 assert.deepEqual(report.runs.map(r=>r.seed),seeds);
 const genomeSha256={},lockSha256={},allFixtures=new Set();
 const rows=report.runs.map(r=>{
  for(const [split,count] of [['selection',selectionPerSize],['holdout',holdoutPerSize]]){
   const fixtures=makePublicFixtures(r.seed,split,count,hash);
   assert.equal(hash(JSON.stringify(fixtures)),r[split+'FixtureSha256']);
   for(const x of fixtures){assert.ok(!allFixtures.has(x),'duplicate scoring fixture');allFixtures.add(x);}
  }
  const rawLock=readLock(r.seed);assert.deepEqual(JSON.parse(rawLock),r.locked);lockSha256[r.seed]=hash(rawLock);
  assert.deepEqual(r.arms.map(a=>a.arm),policies);assert.deepEqual(r.locked.map(a=>a.arm),policies);
  const arms=r.arms.map((a,i)=>{
   assert.equal(a.seed,r.seed);assert.equal(a.selectionPolicy,'worst-width');assert.equal(a.mutationPolicy,floor?'homophone-weighted':a.arm);assert.deepEqual(a.goals,ALL_GOALS);
   const constrained=floor&&a.arm==='weighted-semantic-floor';if(floor)assert.equal(a.semanticFloor,constrained);
   const localArm=local&&a.arm.startsWith('local-');
   if(!localArm)for(const x of a.attempts.filter(x=>x.operator==='pruning'))assert.notEqual(x.proposal?.scope,'local-edge');
   assert.equal(a.attempts.length,generations*2);
   a.attempts.forEach((x,j)=>{assert.equal(x.generation,Math.floor(j/2)+1);assert.equal(x.operator,j%2?'pruning':'rotation');assert.ok(['qualified','duplicate','rejected'].includes(x.status));assert.ok(validId(x.id));assert.ok(validId(x.parent));
    if(x.reason==='selection semantic floor'){assert.ok(constrained&&x.status==='rejected');assert.equal(passesSemanticFloor(x.selectionDeltaByWidth),false);}
    else if(floor)assert.ok(!Object.hasOwn(x,'selectionDeltaByWidth'),'unexpected rejection deltas');
   });
   const ids=a.finalists.map(f=>f.id);assert.ok(ids.length>=1&&ids.length<=2&&new Set(ids).size===ids.length);
   assert.deepEqual(r.locked[i],{arm:a.arm,seed:r.seed,ids});assert.deepEqual(a.history.at(-1).ids,ids);
   const finalists=a.finalists.map(f=>{
    assert.ok(validId(f.id));const raw=readGenome(f.id);assert.equal(hash(canonicalJSON(JSON.parse(raw))),f.id);genomeSha256[f.id]=hash(raw);
    assert.equal(f.checksumBits,32);assert.equal(f.bounds.length,caps.length);
    for(const c of caps){const b=f.bounds.find(x=>x.size===c.size);assert.ok(Number.isSafeInteger(b?.maxWords)&&b.maxWords>0&&b.maxWords<=c.maxWords);}
    assert.ok(Number.isSafeInteger(f.validation.tests)&&f.validation.tests>0&&Number.isSafeInteger(f.validation.mutations)&&f.validation.mutations>0);assert.equal(f.validation.mutationAccepts,0);
    const delta=widthMap((w,k)=>{
     const d=score(f.holdout,w,k,holdoutPerSize)-score(r.frozen.compact23,w,k,holdoutPerSize);
     if(ALL_GOALS.includes(k))assert.ok(Math.abs(d-f.holdoutDeltaByWidth[w][k])<1e-12,'reported delta mismatch');
     if(f.id===pins.compactId)assert.equal(d,0,'incumbent differs from frozen score');
     return d;
    });
    let selectionDeltaByWidth;
    if(floor||local){
     selectionDeltaByWidth=f.selectionDeltaByWidth;
     for(const w of widths)for(const k of ALL_GOALS){const d=selectionDeltaByWidth[w]?.[k];assert.ok(Number.isFinite(d)&&d>=-1&&d<=1);const rawScore=score(f.rawSelection,w,k,selectionPerSize);if(local)assert.ok(Math.abs(d-(rawScore-score(r.baselineRawSelection,w,k,selectionPerSize)))<1e-12,'baseline-relative selection mismatch');if(f.id===pins.compactId)assert.equal(d,0);}
     for(const k of ALL_GOALS)assert.ok(Math.abs(f.selection[k]-(1+Math.min(...widths.map(w=>selectionDeltaByWidth[w][k])))/2)<1e-12,'selection aggregate mismatch');
     if(constrained)assert.ok(passesSemanticFloor(selectionDeltaByWidth),'locked finalist violates selection floor');
    }
    return {id:f.id,bounds:f.bounds,checksumBits:f.checksumBits,validation:f.validation,holdoutByWidth:f.holdout.bySize,delta,...((floor||local)?{selectionDeltaByWidth}: {})};
   });
   for(const x of a.attempts.filter(x=>x.operator==='pruning'&&x.proposal?.status==='proposed'))if(!localArm&&a.arm!=='random-type')assert.ok(x.proposal.homophonePartners>0,'directed proposal without collision');
   return {policy:a.arm,attempts:a.attempts,history:a.history,finalists,diagnostics:proposalDiagnostics(a.attempts),...(localArm?{localDiagnostics:localProposalDiagnostics(a.attempts,a.arm)}:{}),...(floor?{floorDiagnostics:floorDiagnostics(a.attempts,finalists)}:{}),meanDelta:widthMap((w,k)=>mean(finalists.map(f=>f.delta[w][k])))};

  });
  const pair=(i,j)=>widthMap((w,k)=>arms[i].meanDelta[w][k]-arms[j].meanDelta[w][k]);
  const contrasts=local?{localSemanticMinusLocalRandom:pair(2,1),localRandomMinusGlobal:pair(1,0),localSemanticMinusGlobal:pair(2,0)}:floor?{floorMinusUnconstrained:pair(1,0)}:{directedMinusRandom:pair(1,0),...(arms.length===3?{weightedMinusRandom:pair(2,0),weightedMinusDirected:pair(2,1)}:{})};
  return {seed:r.seed,selectionFixtureSha256:r.selectionFixtureSha256,holdoutFixtureSha256:r.holdoutFixtureSha256,uniqueEvaluations:r.uniqueEvaluations,frozen:r.frozen,...(local?{baselineRawSelection:r.baselineRawSelection}:{}),arms,contrasts,...((floor||local)?{}:{directedMinusRandom:contrasts.directedMinusRandom})};
 });
 const attempts=rows.flatMap(r=>r.arms.flatMap(a=>a.attempts));
 const meanContrasts=Object.fromEntries(Object.keys(rows[0].contrasts).map(name=>[name,widthMap((w,k)=>mean(rows.map(r=>r.contrasts[name][w][k])))]));
 const byPolicy=Object.fromEntries(policies.map(policy=>{
  const arms=rows.map(r=>r.arms.find(a=>a.policy===policy));
  return [policy,{...proposalDiagnostics(arms.flatMap(a=>a.attempts)),...(local&&policy.startsWith('local-')?{localDiagnostics:localProposalDiagnostics(arms.flatMap(a=>a.attempts),policy)}:{}),...(floor?{floorDiagnostics:floorDiagnostics(arms.flatMap(a=>a.attempts),arms.flatMap(a=>a.finalists))}:{}),selectedSlots:arms.reduce((n,a)=>n+a.finalists.length,0),incumbentSlots:arms.reduce((n,a)=>n+a.finalists.filter(f=>f.id===pins.compactId).length,0),meanDelta:widthMap((w,k)=>mean(arms.map(a=>a.meanDelta[w][k])))}];
 }));
 return {schema:'BFL-directed-paired-summary/1',profile:report.profile,config:report.config,source:report.source,lockSha256,genomeSha256,metrics,unit:'raw score difference; multiply by 100 for percentage points',runs:rows,attemptCounts:Object.fromEntries(['qualified','duplicate','rejected'].map(s=>[s,attempts.filter(a=>a.status===s).length])),selectedSlots:rows.reduce((n,r)=>n+r.arms.reduce((s,a)=>s+a.finalists.length,0),0),byPolicy,meanContrasts,...((floor||local)?{}:{meanDirectedMinusRandom:meanContrasts.directedMinusRandom}),limitations:'Each seed has equal weight; mean over actual locked slots (one or two), not padded or best-only. Descriptive proxy comparisons; no human outcomes or promotion.'};
}
const contrastTitles={directedMinusRandom:'Directed minus random pruning',weightedMinusRandom:'Weighted minus random pruning',weightedMinusDirected:'Weighted minus directed pruning',floorMinusUnconstrained:'Semantic floor minus unconstrained',localSemanticMinusLocalRandom:'Local semantic minus local random',localRandomMinusGlobal:'Local random minus global weighted',localSemanticMinusGlobal:'Local semantic minus global weighted'};
export function renderChart(s,contrast=Object.keys(s.meanContrasts)[0]){
 assert.ok(Object.hasOwn(contrastTitles,contrast)&&Object.hasOwn(s.meanContrasts,contrast));const title=contrastTitles[contrast];
 const names=['Coherence','Recall distinctiveness','Semantic distinctiveness','Homophone exposure'],keys=metrics.slice(0,4);
 const rows=[...s.runs.map(r=>({label:String(r.seed),d:r.contrasts[contrast]})),{label:'Seed mean',d:s.meanContrasts[contrast]}];
 const height=167+rows.length*43;
 const t=(x,y,v,size=15,extra='')=>'<text x="'+x+'" y="'+y+'" font-size="'+size+'" '+extra+'>'+v+'</text>';
 let svg='<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1040 '+height+'" width="1040" height="'+height+'" role="img" aria-labelledby="t d"><title id="t">'+title+', paired by seed</title><desc id="d">Signed percentage-point differences between mean locked finalist scores. Each seed is shown separately. Lower homophone exposure is favorable.</desc><rect width="1040" height="'+height+'" fill="white"/><g font-family="Arial,Helvetica,sans-serif" fill="#172735">';
 svg+=t(24,35,title,25,'font-weight="700"')+t(24,61,'Paired seed-level differences in percentage points; '+s.runs.length+' seeds',17);
 for(let j=0;j<4;j++){let x=174+j*210;svg+=t(x+100,92,names[j],16,'font-weight="700" text-anchor="middle"')+t(x+50,115,'256 bits',14,'text-anchor="middle"')+t(x+150,115,'264 bits',14,'text-anchor="middle"');}
 for(const [i,r] of rows.entries()){const y=126+i*43;svg+=t(24,y+26,r.label,15,i===rows.length-1?'font-weight="700"':'');for(const [j,k] of keys.entries())for(const [wix,w] of widths.entries()){const v=r.d[w][k]*100,x=174+j*210+wix*100,rounded=Math.abs(v).toFixed(2),signed=rounded==='0.00'?'0.00':(v<0?'−':'+')+rounded,good=(j===3?-v:v)>0;svg+='<rect x="'+x+'" y="'+y+'" width="100" height="39" fill="'+(rounded==='0.00'?'#eeeeee':good?'#d5e5e9':'#f0e2d5')+'" stroke="white"/>'+t(x+50,y+25,signed,16,'font-weight="700" text-anchor="middle"');}}
 svg+=t(24,height-22,'Lower homophone exposure is favorable; higher other scores are favorable. Proxy data, not human recall.',15)+'</g></svg>\n';return svg;
}
// A stacked count chart is a part-to-whole view of each policy's pruning budget.
// Keep no-target and distinct-target counts separate: they overlap outcome categories.
export function renderProposalChart(s){
 const names=Object.keys(s.byPolicy),colors=['#325b70','#a7bec9','#ddd1bf'];
 const h=153+names.length*68;
 const txt=(x,y,v,size=15,bold=false,extra='')=>'<text x="'+x+'" y="'+y+'" font-size="'+size+'" '+(bold?'font-weight="700" ':'')+extra+'>'+v+'</text>';
 let svg='<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1040 '+h+'" width="1040" height="'+h+'" role="img" aria-labelledby="t d"><title id="t">Pruning proposal outcomes by policy</title><desc id="d">Qualified, duplicate and rejected pruning attempts; distinct proposed words and no-target attempts reported separately.</desc><rect width="1040" height="'+h+'" fill="white"/><g font-family="Arial,Helvetica,sans-serif" fill="#172735">';
 svg+=txt(24,35,'Pruning proposal diversity and outcomes',25,true)+txt(24,60,s.runs.length+' matched seeds; rotation attempts excluded',17);
 outcomes.forEach((status,i)=>{svg+='<rect x="'+(24+i*200)+'" y="77" width="20" height="20" fill="'+colors[i]+'" stroke="#325b70"/>'+txt(51+i*200,93,status,16,true);});
 const max=Math.max(...names.map(name=>s.byPolicy[name].pruningAttempts));
 names.forEach((name,i)=>{
  const p=s.byPolicy[name],y=115+i*68;let x=245;
  svg+=txt(24,y+23,name,16,true);
  for(const [j,status] of outcomes.entries()){const count=p.pruningOutcomes[status],w=510*count/max;if(w){svg+='<rect x="'+x+'" y="'+y+'" width="'+w+'" height="32" fill="'+colors[j]+'" stroke="white"/>'+txt(x+w/2,y+22,String(count),15,true,'text-anchor="middle" fill="'+(j===0?'white':'#172735')+'"');x+=w;}}
  svg+=txt(245,y+51,'Q '+p.pruningOutcomes.qualified+'  /  D '+p.pruningOutcomes.duplicate+'  /  R '+p.pruningOutcomes.rejected+'  (n='+p.pruningAttempts+')',14)+txt(780,y+19,p.distinctTargets+' distinct word types',15,true)+txt(780,y+40,p.noTarget+' no-target attempts',14);
 });
 return svg+txt(24,h-16,'Outcomes partition attempts; word diversity counts are separate, not additional slices.',15)+'</g></svg>\n';
}
export function renderFloorChart(s){
 assert.equal(s.profile,'semantic-floor');
 const h=350,txt=(x,y,v,z=16,b=false)=>'<text x="'+x+'" y="'+y+'" font-size="'+z+'" '+(b?'font-weight="700"':'')+'>'+v+'</text>';
 let svg='<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1040 '+h+'" width="1040" height="'+h+'" role="img" aria-labelledby="t d"><title id="t">Semantic floor selection and holdout outcomes</title><desc id="d">Proposal rejections and actual non-incumbent finalist counts; empty denominators are not zero percent.</desc><rect width="1040" height="'+h+'" fill="white"/><g font-family="Arial,Helvetica,sans-serif" fill="#172735">';
 svg+=txt(24,35,'Semantic floor: selection versus unseen fixtures',24,true)+txt(24,62,'Four matched seeds; slots, not independent human-memory outcomes',16);
 svg+=txt(24,101,'Policy',16,true)+txt(270,101,'Floor rejects',16,true)+txt(420,101,'Other rejects',16,true)+txt(570,101,'Incumbent slots',16,true)+txt(780,101,'Holdout floor passes',16,true);
 Object.entries(s.byPolicy).forEach(([name,p],i)=>{const d=p.floorDiagnostics,y=120+i*83;svg+='<rect x="16" y="'+y+'" width="1008" height="72" fill="'+(i?'#d5e5e9':'#eeeeee')+'"/>'+txt(24,y+28,name,16,true)+txt(270,y+28,d.floorRejected+' / '+p.attempts,16)+txt(420,y+28,d.otherRejected+' / '+p.attempts,16)+txt(570,y+28,d.incumbentSlots+' / '+d.selectedSlots,16)+txt(780,y+28,d.holdoutPassSlots+' / '+d.nonIncumbentSlots,16,true)+txt(780,y+52,d.holdoutPassFraction===null?'N/A: no non-incumbents':(100*d.holdoutPassFraction).toFixed(1)+'%',15);});
 return svg+txt(24,314,'Holdout passes require semantic non-regression at both 256 and 264 bits; incumbents excluded.',15)+txt(24,336,'A floor on selection data is not a generalisation guarantee.',15)+'</g></svg>\n';
}
if(process.argv[1]&&new URL('file://'+process.argv[1]).href===import.meta.url){
 const [artifact,out]=process.argv.slice(2);assert.ok(artifact&&out,'Usage: summarize-directed-pruning.mjs ARTIFACT_DIR OUTPUT_DIR');
 const raw=readFileSync(join(artifact,'fitness-results','report.json')),report=JSON.parse(raw);
 for(const [key,file] of Object.entries({pronunciation:'pronunciation.json',embeddings:'semantic-embeddings.json',vocabulary:'vocabulary.txt'}))assert.equal(hash(readFileSync(join(artifact,'fitness-evidence',file))),pins.evidenceSha256[key]);
 const s=summarize(report,seed=>readFileSync(join(artifact,'fitness-results','selection-'+seed+'.json')),id=>readFileSync(join(artifact,'fitness-results',id+'.genome.json')));
 s.reportSha256=hash(raw);
 mkdirSync(out,{recursive:true});writeFileSync(join(out,'paired-summary.json'),JSON.stringify(s,null,2)+'\n',{flag:'wx'});writeFileSync(join(out,'paired-summary.svg'),renderChart(s),{flag:'wx'});
 for(const name of Object.keys(s.meanContrasts).slice(1))writeFileSync(join(out,name+'.svg'),renderChart(s,name),{flag:'wx'});
 writeFileSync(join(out,'proposal-outcomes.svg'),renderProposalChart(s),{flag:'wx'});
 if(s.profile==='semantic-floor')writeFileSync(join(out,'semantic-floor-outcomes.svg'),renderFloorChart(s),{flag:'wx'});
 console.log(JSON.stringify({profile:s.profile,reportSha256:s.reportSha256,attemptCounts:s.attemptCounts,selectedSlots:s.selectedSlots,meanContrasts:s.meanContrasts,byPolicy:s.byPolicy},null,2));
}
