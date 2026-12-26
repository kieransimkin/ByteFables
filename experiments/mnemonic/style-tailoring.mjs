// Explicit requirement-driven offline codec selection. No model at decode time.
import { compileCountedGrammar } from './counted-grammar.mjs';
import { pruneLanguage } from './grammar-language-policy.mjs';
import { validateLexicalEvidence,lexicalConfusions,scoreLexicalStory } from './lexical-fitness.mjs';
export const STYLE_OBJECTIVES=Object.freeze(['coherent','absurd','vivid','cool','diligent','rhythm','familiarity','phonetic','sensory']);
export const DEFAULT_TRACKS=Object.freeze([
 Object.freeze({id:'compact',priority:'length',maxWords32:24,weights:Object.freeze({coherent:3,familiarity:3,phonetic:3,vivid:1}),pruneFractions:Object.freeze([0,.025,.05,.1,.15])}),
 Object.freeze({id:'quirky',priority:'quality',maxWords32:36,weights:Object.freeze({absurd:3,vivid:3,cool:2,coherent:2,familiarity:1,phonetic:1}),pruneFractions:Object.freeze([0,.1,.2,.35])})
]);
export function validateTrack(t){
 if(!t||typeof t.id!=='string'||!/^[a-z][a-z0-9-]{0,31}$/.test(t.id)||!['length','quality'].includes(t.priority)||!Number.isSafeInteger(t.maxWords32)||t.maxWords32<2||t.maxWords32>128||!t.weights||!Object.keys(t.weights).length||
 Object.entries(t.weights).some(([k,v])=>!STYLE_OBJECTIVES.includes(k)||!Number.isFinite(v)||v<0||v>100)||!Object.values(t.weights).some(v=>v>0)||
 !Array.isArray(t.pruneFractions)||!t.pruneFractions.length||t.pruneFractions.length>8||new Set(t.pruneFractions).size!==t.pruneFractions.length||t.pruneFractions.some(v=>!Number.isFinite(v)||v<0||v>=1))throw Error('Invalid style track');
 return t;
}
export function weightedQuality(scores,track){
 validateTrack(track);let sum=0,weight=0;
 for(const [k,w] of Object.entries(track.weights)){if(!w)continue;if(!Number.isFinite(scores[k]))throw Error('Missing style score '+k);sum+=w*scores[k];weight+=w;}
 return sum/weight;
}
export function vocabulary(graph){return [...new Set(Object.values(graph.nodes).flatMap(n=>n.edges.flatMap(e=>e.words)))].sort();}
export function pruneVocabulary(graph,table,track,fraction){
 validateTrack(track);validateLexicalEvidence(table);
 if(!Number.isFinite(fraction)||fraction<0||fraction>=1)throw Error('Invalid pruning fraction');
 const words=vocabulary(graph),genome={resources:{sentences:[{graph}]}};
 const confusions=lexicalConfusions(table,genome).confusable;
 // Lexical deletion proposals only; pair/style preferences are evaluated
 // on emitted STORIES separately. Missing sensory evidence is not invented.
 const lexicalWeights={familiarity:track.weights.familiarity??1,phonetic:track.weights.phonetic??1,sensory:track.weights.sensory??(track.priority==='quality'?1:0)};
 const weight=Object.values(lexicalWeights).reduce((a,b)=>a+b,0)||1;
 const scored=words.map(w=>{const s=scoreLexicalStory(table,w,confusions);return {w,score:Object.entries(lexicalWeights).reduce((a,[k,v])=>a+v*s[k],0)/weight};});
 scored.sort((a,b)=>a.score-b.score||(a.w<b.w?-1:a.w>b.w?1:0));
 const removed=scored.slice(0,Math.floor(words.length*fraction)).map(r=>r.w),bad=new Set(removed);
 const g=JSON.parse(JSON.stringify(graph));
 for(const n of Object.values(g.nodes))for(const e of n.edges)e.words=e.words.filter(w=>!bad.has(w));
 const result=pruneLanguage(g);
 return {graph:result,removed,vocabularyBefore:words.length,vocabularyAfter:result?vocabulary(result).length:0};
}
// Repeat-machine exact capacity. Includes all nonempty canonical stories
// through W words and accounts for every size band, not sampled outputs.
export function frameCeilings(graph,maxWords=1024){
 const rows=compileCountedGrammar('style-count',graph).rows;
 const sizes=[32,33,256,264],counts=[1n],bounds=[];let capacity=0n,target=0n,index=0;
 for(const n of sizes)bounds.push({size:n,required:(target+=1n<<BigInt(8*n+32)).toString(),maxWords:null});
 for(let w=1;w<=maxWords&&index<bounds.length;w++){
  let n=0n;for(const r of rows)if(r.words<=w)n+=r.capacity*counts[w-r.words];counts.push(n);capacity+=n;
  while(index<bounds.length&&capacity>=BigInt(bounds[index].required)){bounds[index].maxWords=w;index++;}
 }
 return bounds;
}
export function compareCandidates(a,b,track){
 validateTrack(track);
 const delta=a.maxWords32-b.maxWords32,quality=b.selectionScore-a.selectionScore;
 return (track.priority==='length'?delta||quality:quality||delta)||a.id.localeCompare(b.id);
}
