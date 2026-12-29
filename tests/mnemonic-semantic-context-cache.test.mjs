import test from 'node:test';
import assert from 'node:assert/strict';
import {createSemanticDistinctivenessScorer} from '../experiments/mnemonic/semantic-distinctiveness.mjs';
const unit=i=>Array.from({length:64},(_,j)=>j===i?127:0);
function evidence(vectors){return {schema:'BFL-semantic-embeddings/0',method:'wordnet-verbnet-idf-signed-random-indexing-v0',dimension:64,scale:127,provenance:{embeddedCount:Object.keys(vectors).length,vocabularyCount:Object.keys(vectors).length},vectors};}
const graph=(rows)=>({graph:{start:'s',nodes:{s:{accept:false,edges:rows.map(([words,to])=>({words,to}))},x:{accept:false,edges:[{words:['clocks'],to:'end'}]},y:{accept:false,edges:[{words:['gates'],to:'end'}]},end:{accept:true,edges:[]}}}});
test('overlapping contexts preserve union order, suffix, missing vectors and equal-vector alternatives',()=>{
 const g={resources:{sentences:[graph([[['fix','mend','unknown'],'x'],[['open'],'y']]),graph([[['fix','paint','mend'],'x'],[['open','close'],'y']])]}};
 const e=evidence({fix:unit(0),mend:unit(0),paint:unit(1),open:unit(2),close:unit(3),clocks:unit(4),gates:unit(5)});
 const s=createSemanticDistinctivenessScorer(g,e);
 const expected=['mend','unknown','paint'];
 for(let i=0;i<3;i++){
  const a=s.alternatives(['fix','clocks'],0);assert.deepEqual([...a],expected);a.clear();
  assert.deepEqual([...s.alternatives(['open','gates'],0)],['close']);
  assert.deepEqual([...s.alternatives(['fix','gates'],0)],[]);
  const score=s.score('Fix clocks. Open gates. Fix gates.');
  assert.deepEqual(score,{semanticDistinctiveness:3/6,semanticTokenCoverage:4/6,completeSlotCoverage:3/6,alternativeCoverage:3/4,meanNearestSimilarity:1/2,highSimilarityFraction:1/6,fixedSlotFraction:2/6,unparsedFraction:2/6});
 }
});
test('eviction and fresh returned sets do not alter scores or context identity',()=>{
 const name=i=>'word'+String.fromCharCode(97+Math.floor(i/26),97+i%26);
 const sentences=[],vectors={},stories=[];
 for(let i=0;i<300;i++){
  const w=name(i),alt='alt'+name(i);
  vectors[w]=unit(i%2);vectors[alt]=unit((i+1)%2);
  sentences.push({graph:{start:'s',nodes:{s:{accept:false,edges:[{words:[w,alt],to:'end'}]},end:{accept:true,edges:[]}}}});
  stories.push([w,alt]);
 }
 const s=createSemanticDistinctivenessScorer({resources:{sentences}},evidence(vectors));
 for(let round=0;round<2;round++)for(const [w,alt] of stories){
  const a=s.alternatives([w],0);assert.deepEqual([...a],[alt]);a.add('unrelated');
  assert.deepEqual(s.score(w+'.'),{semanticDistinctiveness:1,semanticTokenCoverage:1,completeSlotCoverage:1,alternativeCoverage:1,meanNearestSimilarity:0,highSimilarityFraction:0,fixedSlotFraction:0,unparsedFraction:0});
 }
});
test('scorer instances isolate cached risks for different embedding tables and grammar edits',()=>{
 const a={resources:{sentences:[graph([[['fix','mend'],'x']])]}};
 const b={resources:{sentences:[graph([[['fix','paint'],'x']])]}};
 const v={fix:unit(0),mend:unit(0),paint:unit(1),clocks:unit(2)};
 const x=createSemanticDistinctivenessScorer(a,evidence(v)),y=createSemanticDistinctivenessScorer(b,evidence(v)),z=createSemanticDistinctivenessScorer(a,evidence({...v,mend:unit(1)}));
 for(let i=0;i<3;i++){
  assert.equal(x.score('Fix clocks.').semanticDistinctiveness,.5);
  assert.equal(y.score('Fix clocks.').semanticDistinctiveness,1);
  assert.equal(z.score('Fix clocks.').semanticDistinctiveness,1);
 }
});
