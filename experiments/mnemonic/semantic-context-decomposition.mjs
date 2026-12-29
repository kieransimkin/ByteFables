// Diagnostic only; no changes to the frozen scorer or codec.
import assert from 'node:assert/strict';
import {correlation} from './panel-transfer-diagnostic.mjs';
export const DOMAIN='BFL-semantic-context-decomposition/1';
export const PANELS=Object.freeze(['context-a','context-b']);
export const WIDTHS=Object.freeze([32,33]);
export const PER_WIDTH=16;
export function fixtures(panel,hash){
 assert.ok(PANELS.includes(panel));
 return WIDTHS.flatMap(w=>Array.from({length:PER_WIDTH},(_,i)=>{
  const k=DOMAIN+':'+panel+':'+w+':'+i;
  return (hash(k)+hash(k+':extra')).slice(0,2*w);
 }));
}
const mean=xs=>xs.length?xs.reduce((a,b)=>a+b,0)/xs.length:null;
const unit=x=>Number.isFinite(x)&&x>=0&&x<=1;
export function compactScore(s){
 const keys=['semanticDistinctiveness','semanticTokenCoverage','completeSlotCoverage','alternativeCoverage','meanNearestSimilarity','highSimilarityFraction','fixedSlotFraction','unparsedFraction'];
 const out=Object.fromEntries(keys.map(k=>[k,s[k]]));
 assert.ok(Object.values(out).every(unit));return out;
}
// Rows: reference text / candidate text; columns: reference / candidate grammar.
// Cross-grammar parse failure is missing common support, not low semantic quality.
export function decompose(row){
 const {rr,rc,cr,cc}=row;
 for(const s of [rr,rc,cr,cc])assert.deepEqual(compactScore(s),s);
 const val=s=>s.semanticDistinctiveness;
 assert.equal(rr.unparsedFraction,0);assert.equal(cc.unparsedFraction,0);
 const nativeDelta=val(cc)-val(rr);
 if(rc.unparsedFraction!==0||cr.unparsedFraction!==0)return {nativeDelta,commonSupport:false,textEffect:null,grammarEffect:null,interaction:null};
 const textEffect=((val(cr)-val(rr))+(val(cc)-val(rc)))/2;
 const grammarEffect=((val(rc)-val(rr))+(val(cc)-val(cr)))/2;
 const interaction=val(cc)-val(rc)-val(cr)+val(rr);
 assert.ok(Math.abs(nativeDelta-textEffect-grammarEffect)<1e-12);
 return {nativeDelta,commonSupport:true,textEffect,grammarEffect,interaction};
}
export function summarizeRows(rows){
 assert.ok(rows.length>0);
 const ds=rows.map(decompose),ok=ds.filter(x=>x.commonSupport);
 for(const r of rows){assert.equal(typeof r.sameText,'boolean');assert.ok(unit(r.coherenceReference)&&unit(r.coherenceCandidate));if(r.sameText){assert.deepEqual(r.rr,r.cr);assert.deepEqual(r.rc,r.cc);assert.equal(r.coherenceReference,r.coherenceCandidate);}}
 return {n:rows.length,commonSupport:ok.length,referenceTextRejectedByCandidate:rows.filter(r=>r.rc.unparsedFraction>0).length,candidateTextRejectedByReference:rows.filter(r=>r.cr.unparsedFraction>0).length,sameText:rows.filter(r=>r.sameText).length,nativeDelta:mean(ds.map(x=>x.nativeDelta)),commonNativeDelta:mean(ok.map(x=>x.nativeDelta)),textEffect:mean(ok.map(x=>x.textEffect)),grammarEffect:mean(ok.map(x=>x.grammarEffect)),interaction:mean(ok.map(x=>x.interaction)),coherenceDelta:mean(rows.map(r=>r.coherenceCandidate-r.coherenceReference)),meanAbsoluteNativeDelta:mean(ds.map(x=>Math.abs(x.nativeDelta))),meanAbsoluteTextEffect:mean(ok.map(x=>Math.abs(x.textEffect))),meanAbsoluteGrammarEffect:mean(ok.map(x=>Math.abs(x.grammarEffect)))};
}
export function summarizeCandidates(rows){
 assert.ok(rows.length>0);
 return Object.fromEntries(WIDTHS.map(w=>{
  const a=rows.map(r=>r.byWidth[w]),supported=rows.filter(r=>r.byWidth[w].commonSupport>0);
  const keys=['nativeDelta','coherenceDelta','meanAbsoluteNativeDelta'];
  const commonKeys=['commonNativeDelta','textEffect','grammarEffect','interaction','meanAbsoluteTextEffect','meanAbsoluteGrammarEffect'];
  const sum=k=>a.reduce((n,r)=>n+r[k],0);
  const weighted=k=>{const n=sum('commonSupport');return n?a.reduce((s,r)=>s+(r[k]??0)*r.commonSupport,0)/n:null;};
  return [w,{candidates:rows.length,candidatesWithCommonSupport:supported.length,n:sum('n'),commonSupport:sum('commonSupport'),sameText:sum('sameText'),referenceTextRejectedByCandidate:sum('referenceTextRejectedByCandidate'),candidateTextRejectedByReference:sum('candidateTextRejectedByReference'),...Object.fromEntries(keys.map(k=>[k,mean(a.map(r=>r[k]))])),...Object.fromEntries(commonKeys.map(k=>[k,weighted(k)])),localNativeCorrelation:correlation(rows.map(r=>r.localGain),a.map(r=>r.nativeDelta)),localTextEffectCorrelation:correlation(supported.map(r=>r.localGain),supported.map(r=>r.byWidth[w].textEffect)),localGrammarEffectCorrelation:correlation(supported.map(r=>r.localGain),supported.map(r=>r.byWidth[w].grammarEffect))}];
 }));
}
