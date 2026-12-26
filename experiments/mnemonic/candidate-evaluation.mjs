// Shared deterministic evaluation boundary for serial and worker execution.
// No candidate gets access to host state, quality weights or worker APIs.
import { validateCandidate } from './functional-genome.mjs';
import { verifyConstruction } from './functional-certificate.mjs';
import { scoreGenomeQuality } from './quality-fitness.mjs';
import { qualifyLanguage, referenceStoryAccepted } from './grammar-language-policy.mjs';
export function evaluateGenome(genome,{fixtures,model,goals,requireConstruction,languagePolicy='reference'}){
 try{
  const language=qualifyLanguage(genome,languagePolicy,model.corpusPacks??null);
  if(language.status==='rejected')return {failure:{status:'rejected',code:'language',reason:language.reason,witness:language.witness??null}};
  const report=validateCandidate(genome,{fixtures,validateStory:languagePolicy==='reference'?text=>referenceStoryAccepted(text,model.corpusPacks??null):null});
  if(report.status!=='tested')return {failure:report};
  if(requireConstruction){
   const c=verifyConstruction(genome);
   if(c.status!=='construction-verified')return {failure:{code:'unproved',reason:c.reason}};
  }
  return {report,language,quality:scoreGenomeQuality(genome,model,fixtures,goals)};
 }catch(e){
  return {failure:{code:typeof e.code==='string'?e.code:'candidate-build-or-fitness',reason:String(e.message).slice(0,200)}};
 }
}
