// Shared deterministic evaluation boundary for serial and worker execution.
// No candidate gets access to host state, quality weights or worker APIs.
import { validateCandidate } from './functional-genome.mjs';
import { verifyConstruction } from './functional-certificate.mjs';
import { scoreGenomeQuality } from './quality-fitness.mjs';
import { qualifyLanguage, candidateStoryValidator } from './grammar-language-policy.mjs';
export function evaluateGenome(genome,{fixtures,model,goals,requireConstruction,languagePolicy='reference',minChecksumBits=0}){
 try{
  const language=qualifyLanguage(genome,languagePolicy,model.corpusPacks??null);
  if(language.status==='rejected')return {failure:{status:'rejected',code:'language',reason:language.reason,witness:language.witness??null}};
  // The opt-in constructive search never trades error-detection bits for
  // brevity. Reject a weaker or unknown construction before sample work.
  let frameBounds=null;
  if(minChecksumBits){
   const cert=verifyConstruction(genome);
   if(cert.status!=='construction-verified')return {failure:{code:'unproved',reason:cert.reason}};
   if(cert.checksumBits<minChecksumBits)return {failure:{code:'checksum-strength',reason:'Checksum below experiment minimum'}};
   if(!Array.isArray(cert.sizes)||cert.sizes.length!==4||cert.sizes.some(r=>!Number.isSafeInteger(r.maxWords)||r.maxWords<1))return {failure:{code:'unproved',reason:'Missing certified per-size frame bounds'}};
   frameBounds=cert.sizes.map(({size,maxWords})=>({size,maxWords}));
  }
  const report=validateCandidate(genome,{fixtures,validateStory:candidateStoryValidator(genome,model.corpusPacks??null,languagePolicy)});
  if(report.status!=='tested')return {failure:report};
  if(requireConstruction&&!minChecksumBits){
   const c=verifyConstruction(genome);
   if(c.status!=='construction-verified')return {failure:{code:'unproved',reason:c.reason}};
  }
  return {report,language,quality:scoreGenomeQuality(genome,model,fixtures,goals),...(frameBounds?{frameBounds}:{})};
 }catch(e){
  return {failure:{code:typeof e.code==='string'?e.code:'candidate-build-or-fitness',reason:String(e.message).slice(0,200)}};
 }
}
