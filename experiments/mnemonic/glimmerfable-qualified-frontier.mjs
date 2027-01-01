// Evidence-only comparison of immutable, experimentally qualified candidates.
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {readFileSync,writeFileSync} from 'node:fs';
import {join} from 'node:path';
import {pathToFileURL} from 'node:url';
export const WIDTHS=[8,16,24,32],SIZES=[32,33];
export const SOURCES=Object.freeze({
 grammar:{run:53150102812,schema:'BFL-glimmerfable-syllable-budget/1',file:'report.json'},
 lexical:{run:53151131868,schema:'BFL-glimmerfable-width-bound-lexical-recovery/1',file:'width-bound-recovery.json'},
 hints:{run:53153447157,schema:'BFL-glimmerfable-erasure-hints/1',file:'erasure-hints.json'},
 extended:{run:53153967674,schema:'BFL-glimmerfable-extended-erasure/1',file:'extended-erasure.json'},
 streamed:{run:53155884529,schema:'BFL-glimmerfable-streamed-erasure/1',file:'streamed-erasure.json'}
});
const sha=x=>createHash('sha256').update(x).digest('hex');
const key=r=>r.policy+'/'+r.mode;
const OUTCOMES=['correct-direct','correct-repair','wrong-direct','wrong-repair','payload-ambiguous','budget','no-valid-payload','invalid'];
export function tally(rows,expected){
 assert.equal(rows.length,expected);
 const outcomes=Object.fromEntries(OUTCOMES.map(k=>[k,0]));
 for(const r of rows){assert.ok(Object.hasOwn(outcomes,r.outcome));outcomes[r.outcome]++;}
 return {cases:expected,correct:outcomes['correct-direct']+outcomes['correct-repair'],wrong:outcomes['wrong-direct']+outcomes['wrong-repair'],outcomes};
}
export function pareto(rows,objectives){
 assert.ok(objectives.length&&objectives.every(o=>[1,-1].includes(o.direction)));
 const dominates=(a,b)=>objectives.every(({field,direction})=>direction*a[field]>=direction*b[field])&&objectives.some(({field,direction})=>direction*a[field]>direction*b[field]);
 for(const r of rows)for(const {field} of objectives)assert.ok(Number.isFinite(r[field]),'Missing objective '+field);
 return rows.filter(a=>!rows.some(b=>b!==a&&dominates(b,a))).map(r=>r.key).sort();
}
const objective=(field,direction)=>({field,direction});
export const VIEWS={
 recovery:[objective('words',-1),objective('lexicalCorrect',1),objective('knownErasureCorrect',1),objective('unknownErasureCorrect',1),objective('wrong',-1)],
 checksumAware:[objective('words',-1),objective('checksumBits',1),objective('lexicalCorrect',1),objective('knownErasureCorrect',1),objective('unknownErasureCorrect',1),objective('wrong',-1)],
 lexicalQuality:[objective('words',-1),objective('floor',1),objective('syllableCap',-1),objective('guaranteedAnchorFraction',1)]
};
function load(root,bits,name){
 const source=SOURCES[name],bytes=readFileSync(join(root,String(bits),name,source.file)),report=JSON.parse(bytes);
 assert.equal(report.schema,source.schema);assert.equal(report.bits,bits);
 assert.equal(report.finalModelEligible,false);assert.equal(report.selectedModel,null);assert.equal(report.humanMemorabilityMeasured,false);
 assert.equal(report.results.length,4);assert.equal(new Set(report.results.map(key)).size,4);
 if(name!=='grammar')assert.equal(report.sourceRun,SOURCES.grammar.run);
 return {report,sha256:sha(bytes),sourceRun:source.run};
}
function checkedArm(report,arm,grammarHash){
 assert.equal(report.sourceReportSha256,grammarHash);
 const r=report.results.find(x=>key(x)===key(arm));assert.ok(r);
 assert.equal(r.genomeId,arm.id);assert.deepEqual(r.schedule,arm.schedule);
 assert.match(r.genomeSha256,/^[0-9a-f]{64}$/);return r;
}
function checkedRows(rows,arm,expected){
 assert.equal(rows.length,expected);
 const witnesses=new Map(arm.witnesses.map(w=>[w.size+'/'+w.index,w.textSha256]));
 const seen=new Set();
 for(const row of rows){
  const digest=witnesses.get(row.size+'/'+row.index);assert.match(digest??'',/^[0-9a-f]{64}$/);
  assert.equal(row.originalSha256??row.textSha256,digest);
  const k=[row.size,row.index,row.kind,row.profile,row.location,row.mode,row.hintKind].join('/');
  assert.ok(!seen.has(k),'Duplicate evidence row');seen.add(k);
 }
 return rows;
}
export function compare(root){
 const records=[],provenance=[];
 for(const bits of WIDTHS){
  const loaded=Object.fromEntries(Object.keys(SOURCES).map(n=>[n,load(root,bits,n)]));
  provenance.push({bits,reports:Object.fromEntries(Object.entries(loaded).map(([n,{sha256,sourceRun}])=>[n,{sha256,sourceRun}]))});
  const {report,sha256:grammarHash}=loaded.grammar;
  for(const arm of report.results){
   assert.equal(arm.status,'canonical-and-words-only-passed');assert.equal(arm.proof.status,'unambiguous');
   assert.equal(arm.certificate.status,'construction-verified');assert.equal(arm.certificate.checksumBits,bits);
   assert.match(arm.id,/^[0-9a-f]{64}$/);
   assert.equal(arm.witnesses.length,128);
   const evidence=Object.fromEntries(Object.keys(SOURCES).filter(n=>n!=='grammar').map(n=>[n,checkedArm(loaded[n].report,arm,grammarHash)]));
   const digests=new Set(Object.values(evidence).map(r=>r.genomeSha256));assert.equal(digests.size,1);
   for(const size of SIZES){
    const lexical=checkedRows(evidence.lexical.rows.filter(r=>r.size===size&&r.profile==='grammar-pruned'),arm,112);
    const kinds=['letter-deletion','letter-substitution','letter-transposition','word-split','word-join','adjacent-word-swap','adjacent-clause-swap'];
    assert.deepEqual(lexical.map(r=>r.index+'/'+r.kind).sort(),Array.from({length:16},(_,i)=>kinds.map(k=>i+'/'+k)).flat().sort());
    const known=checkedRows(evidence.extended.rows.filter(r=>r.size===size&&r.mode==='known-position'&&r.location==='tail'),arm,2);
    const unknown=checkedRows(evidence.streamed.rows.filter(r=>r.size===size&&r.mode==='unknown-position'&&r.location==='tail'),arm,2);
    const priorUnknown=checkedRows(evidence.extended.rows.filter(r=>r.size===size&&r.mode==='unknown-position'&&r.location==='tail'),arm,2);
    for(const panel of [known,unknown,priorUnknown])assert.deepEqual(panel.map(r=>r.index).sort(),[0,1]);
    for(const r of unknown){
     const old=priorUnknown.find(x=>x.index===r.index);
     assert.ok(old);assert.equal(old.erasedSha256,r.erasedSha256);assert.equal(old.outcome,r.baselineOutcome);
     assert.deepEqual(old.census,r.census);
    }
    const hints=checkedRows(evidence.hints.rows.filter(r=>r.size===size&&r.mode==='known-position'&&r.location==='tail'&&r.hintKind==='two-initials'),arm,8);
    assert.deepEqual(hints.map(r=>r.index).sort(),[0,1,2,3,4,5,6,7]);
    const scores={lexical:tally(lexical,112),knownErasure:tally(known,2),unknownErasure:tally(unknown,2),hintedErasure:tally(hints,8)};
    const o=arm.observed.find(r=>r.size===size);assert.ok(o&&o.tailClauses>0);
    const words=arm.schedule[SIZES.indexOf(size)];
    records.push({key:bits+'/'+key(arm)+'/'+size,genomeId:arm.id,genomeSha256:[...digests][0],policy:arm.policy,mode:arm.mode,size,checksumBits:bits,words,floor:arm.floor/100,syllableCap:arm.cap,meanSyllables:o.spoken.meanSyllables,meanZipf:o.quality.meanZipf,guaranteedAnchorFraction:o.required/o.tailClauses,observedAnchorFraction:o.anchored/o.tailClauses,rolesObserved:o.characters.length,settingsObserved:o.settings.length,lexicalCorrect:scores.lexical.correct,knownErasureCorrect:scores.knownErasure.correct,unknownErasureCorrect:scores.unknownErasure.correct,wrong:Object.values(scores).reduce((n,r)=>n+r.wrong,0),scores});
   }
  }
 }
 assert.equal(records.length,32);assert.equal(new Set(records.map(r=>r.key)).size,32);
 const frontiers=Object.fromEntries(SIZES.map(size=>[size,Object.fromEntries(Object.entries(VIEWS).map(([name,objectives])=>[name,pareto(records.filter(r=>r.size===size),objectives)]))]));
 return {schema:'BFL-glimmerfable-qualified-frontier/1',provenance,records,objectives:VIEWS,frontiers,selectedModel:null,finalModelEligible:false,humanMemorabilityMeasured:false,limitations:'Descriptive non-dominance on fixed synthetic panels; no population recovery rates, weighted composite, human recall result or final model selection. Known and unknown erasure panels contain only two trials per arm and size. Checksum width is a separate objective, not authentication.'};
}
function main(){
 const [root,out]=process.argv.slice(2);assert.ok(root&&out);
 const report=compare(root);writeFileSync(out,JSON.stringify(report,null,2)+'\n',{flag:'wx'});
 console.log(JSON.stringify({frontiers:report.frontiers,records:report.records},null,2));
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href)main();
