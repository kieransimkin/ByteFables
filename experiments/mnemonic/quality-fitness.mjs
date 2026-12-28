// Fitness is calculated only after the hard validity gate has passed.
import { readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { compileGenome } from './functional-genome.mjs';
import { trainQuality, scoreStory, CRITERIA, objectiveValue } from './quality-model.mjs';
import { LEXICAL_OBJECTIVES, validateLexicalEvidence, lexicalConfusions, scoreLexicalStory, scoreRecallDistinctiveness } from './lexical-fitness.mjs';
import { validateContextualModel,scoreCompatibilityStory } from './contextual-reward.mjs';
import { createSemanticDistinctivenessScorer } from './semantic-distinctiveness.mjs';
export function trainDefaultQuality(){
 const raw=readFileSync(new URL('./quality-labels-v0.json',import.meta.url),'utf8');
 const {model,evaluation}=trainQuality(JSON.parse(raw));
 return {model,evaluation,datasetSha256:createHash('sha256').update(raw).digest('hex')};
}
export function scoreGenomeQuality(genome,model,fixtures,objective){
 // Evaluate the 32 and 33 byte profiles separately, then average the story
 // scores. Longer cases still pass the all-size hard validation gate.
 const compiled=compileGenome(genome),inputs=fixtures.filter(x=>[64,66].includes(x.length));
 const objectives=Array.isArray(objective)?objective:[objective];
 const table=model.lexicalEvidence??null,contextModel=model.contextual??null;
 if(objectives.includes('compatibility')&&!contextModel)throw Error('Compatibility objective requires an explicit contextual model');
 if(contextModel)validateContextualModel(contextModel);
 const contextual=contextModel?{compatibility:0,rawCompatibility:0,contextCoverage:0}:null;
 if(objectives.some(k=>LEXICAL_OBJECTIVES.includes(k))&&!table)throw Error('Lexical objectives require an explicit evidence manifest');
 if(table)validateLexicalEvidence(table);
 const confusions=table?lexicalConfusions(table,genome):null;
 const lexicalKeys=['familiarity','sensory','phonetic','frequencyCoverage','sensoryCoverage','pronunciationCoverage','homophoneFraction','syllablesPerKnownWord'];
 const lexical=table?Object.fromEntries(lexicalKeys.map(k=>[k,0])):null;
 const recallRisk=objectives.includes('recallDistinctiveness')?{recallDistinctiveness:0,pronunciationCoverage:0,withinStoryNearPhoneFraction:0,crossClauseRepeatFraction:0,vocabularyHomophoneFraction:0}:null;
 const semanticScorer=objectives.includes('semanticDistinctiveness')?createSemanticDistinctivenessScorer(genome,model.semantic):null;
 const semanticRisk=semanticScorer?{semanticDistinctiveness:0,semanticTokenCoverage:0,completeSlotCoverage:0,alternativeCoverage:0,meanNearestSimilarity:0,highSimilarityFraction:0,fixedSlotFraction:0,unparsedFraction:0}:null;
 const diagnostics=['repeatFraction','duplicateSentenceFraction','oneWordFraction','repeatedBigramFraction','adjacentRepeatFraction','storyQualityFactor'];
 const totals=Object.fromEntries([...CRITERIA,...diagnostics].map(k=>[k,0])),rawScores=Object.fromEntries(CRITERIA.map(k=>[k,0]));
 const worst={duplicateSentenceFraction:0,oneWordFraction:0,repeatedBigramFraction:0};
 for(const x of inputs){
  const out=compiled.run('encode',[x]).value;
  if(out.tag!=='some')throw Error('Validated candidate failed fitness encoding');
  const score=scoreStory(model,out.value);
  for(const k of Object.keys(totals))totals[k]+=score[k]/inputs.length;
  for(const k of CRITERIA)rawScores[k]+=score.rawScores[k]/inputs.length;
  for(const k of Object.keys(worst))worst[k]=Math.max(worst[k],score[k]);
  if(contextModel){const r=scoreCompatibilityStory(contextModel,out.value);
   contextual.compatibility+=r.compatibility*score.storyQualityFactor/inputs.length;
   contextual.rawCompatibility+=r.compatibility/inputs.length;contextual.contextCoverage+=r.contextCoverage/inputs.length;}
  if(table){const evidence=scoreLexicalStory(table,out.value,confusions.confusable);for(const k of lexicalKeys)lexical[k]+=evidence[k]/inputs.length;}
  if(semanticScorer){const e=semanticScorer.score(out.value);for(const k of Object.keys(semanticRisk))semanticRisk[k]+=e[k]/inputs.length;}
  if(recallRisk){const evidence=scoreRecallDistinctiveness(table,out.value,confusions.confusable);for(const k of Object.keys(recallRisk))recallRisk[k]+=evidence[k]/inputs.length;}
 }
 const scores={...totals,...(lexical??{}),...(contextual??{}),...(semanticRisk?{semanticDistinctiveness:semanticRisk.semanticDistinctiveness}:{}),...(recallRisk?{recallDistinctiveness:recallRisk.recallDistinctiveness}:{})};
 return {scores,rawScores,worst,objectives,objectiveValues:Object.fromEntries(objectives.map(k=>[k,objectiveValue(scores,k)])),stories:inputs.length,
  ...(contextual?{contextual}:{}),...(semanticRisk?{semanticRisk}:{}),...(recallRisk?{recallRisk}:{}),...(lexical?{lexical:{...lexical,vocabularyWords:confusions.words,confusableVocabularyWords:confusions.confusable.size}}:{})};
}
