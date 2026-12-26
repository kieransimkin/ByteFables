// Direct evidence objectives, distinct from learned ordinal quality.
// Values are explicit heuristic indices, not measured recall probabilities.
export const LEXICAL_OBJECTIVES=Object.freeze(['familiarity','sensory','phonetic']);
const validated=new WeakSet(),clamp=x=>Math.max(0,Math.min(1,x));
const tokens=s=>s.toLowerCase().match(/[a-z]+/g)??[];
export function validateLexicalEvidence(table){
 if(!table||typeof table!=='object'||table.schema!=='BFL-lexical-evidence/0'||!table.provenance||typeof table.provenance!=='object'||!table.words||typeof table.words!=='object'||Array.isArray(table.words))throw Error('Invalid lexical evidence manifest');
 if(validated.has(table))return table;
 const keys=Object.keys(table.words);
 if(!keys.length||keys.length>50000)throw Error('Invalid lexical evidence size');
 for(const w of keys){
  const r=table.words[w];
  if(!/^[a-z]{1,64}$/.test(w)||!r||!Number.isFinite(r.zipf)||r.zipf<0||r.zipf>9||!(r.syllables===null||Number.isInteger(r.syllables)&&r.syllables>=1&&r.syllables<=64)||!Array.isArray(r.phones)||r.phones.length>64||r.phones.some(p=>typeof p!=='string'||!p.length||p.length>512||!/^[A-Z]+(?: [A-Z]+)*$/.test(p))||new Set(r.phones).size!==r.phones.length||(r.syllables===null)!==(r.phones.length===0)||!(r.sensory===null||Number.isFinite(r.sensory)&&r.sensory>=0&&r.sensory<=5))throw Error('Invalid lexical evidence entry '+w);
 }
 validated.add(table);return table;
}
const get=(table,w)=>Object.hasOwn(table.words,w)?table.words[w]:null;
export function lexicalConfusions(table,genome){
 const words=new Set(),phones=new Map(),confusable=new Set();
 for(const s of genome.resources.sentences)for(const n of Object.values(s.graph.nodes))for(const e of n.edges)for(const w of e.words)words.add(w);
 for(const w of words){
  const r=get(table,w);
  for(const p of r?.phones??[]){
   const previous=phones.get(p);
   if(previous!==undefined&&previous!==w){confusable.add(previous);confusable.add(w);}
   else phones.set(p,w);
  }
 }
 return {words:words.size,confusable};
}
export function scoreLexicalStory(table,text,confusable=new Set()){
 const ws=tokens(text);if(!ws.length)throw Error('Empty lexical story');
 const n=ws.length;
 let familiarity=0,sensory=0,phonetic=0,known=0,sensoryKnown=0,pronounced=0,homophones=0,syllables=0;
 for(const w of ws){
  const r=get(table,w);if(!r)continue;
  known++;familiarity+=clamp((r.zipf-2)/3);
  if(r.sensory!==null){sensoryKnown++;sensory+=r.sensory/5;}
  if(r.syllables!==null){
   pronounced++;syllables+=r.syllables;
   const collision=confusable.has(w);homophones+=collision;
   phonetic+=.6*clamp((5-r.syllables)/4)+.4*(collision?0:1);
  }
 }
 return {familiarity:familiarity/n,sensory:sensory/n,phonetic:phonetic/n,frequencyCoverage:known/n,sensoryCoverage:sensoryKnown/n,
  pronunciationCoverage:pronounced/n,homophoneFraction:homophones/n,syllablesPerKnownWord:pronounced?syllables/pronounced:0};
}
