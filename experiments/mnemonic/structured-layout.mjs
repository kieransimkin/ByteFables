// Structural research diagnostics and optional fixed-block transcription.
// Canonical BFL decoding remains strict. No linguistic model at recovery.
import {canonicalSentence,compileGenome} from './functional-genome.mjs';
import {verifyConstruction} from './functional-certificate.mjs';

const BLOCK_SCHEMES=new Set(['full-radix-positional-sentence-blocks','distinct-sentence-partial-permutation+spread']);
export function createFixedWordLayout(genome){
 const cert=verifyConstruction(genome);
 if(cert.status!=='construction-verified'||cert.checksumBits!==32||!BLOCK_SCHEMES.has(cert.scheme))throw Error('A certified 32-bit fixed-block construction is required');
 const width=cert.blockWords,allowed=new Set(cert.sizes.map(s=>s.maxWords));
 if(!Number.isSafeInteger(width)||width<2||width>6||cert.sizes.some(s=>s.maxWords!==s.digits*width))throw Error('Invalid fixed-block certificate');
 const c=compileGenome(genome);
 // Presentation adapter, not an alteration to the original canonical map.
 // The caller must know this exact genome. Punctuation-free text is allowed
 // only here, and only with a unique fixed grouping and exact known length.
 function restore(text){
  if(typeof text!=='string'||text.length>65536||!/^[A-Za-z \t\r\n]+$/.test(text))return null;
  const trimmed=text.trim();if(!trimmed)return null;
  const words=trimmed.toLowerCase().split(/[ \t\r\n]+/);
  if(!allowed.has(words.length)||words.some(w=>w.length>64))return null;
  const clauses=[];
  for(let i=0;i<words.length;i+=width){const s=words.slice(i,i+width).join(' ');clauses.push(s[0].toUpperCase()+s.slice(1)+'.');}
  return clauses.join(' ');
 }
 return Object.freeze({width,sizes:cert.sizes.map(s=>({size:s.size,words:s.maxWords})),restore,
  wordsOnly(text){
   if(!canonicalSentence(text)||c.run('decode',[text]).value.tag!=='some')return null;
   const words=text.toLowerCase().replaceAll('.','');
   return restore(words)===text?words:null;
  },
  decode(text){const canonical=restore(text);return canonical===null?{tag:'none'}:c.run('decode',[canonical]).value;}
 });
}
export function storyStructure(text){
 if(!canonicalSentence(text))throw Error('Expected canonical public story');
 const clauses=text.slice(0,-1).toLowerCase().split('. '),words=clauses.flatMap(s=>s.split(' '));
 const openings=clauses.map(s=>s.split(' ')[0]),lengths=clauses.map(s=>s.split(' ').length);
 return {words:words.length,characters:text.length,clauses:clauses.length,
  minClauseWords:Math.min(...lengths),maxClauseWords:Math.max(...lengths),
  distinctWordFraction:new Set(words).size/words.length,
  distinctOpeningFraction:new Set(openings).size/clauses.length,
  duplicateClauseFraction:1-new Set(clauses).size/clauses.length};
}
export function measureStructure(compiled,fixtures){
 if(!fixtures.length)throw Error('Empty structure sample');
 const rows=fixtures.map(x=>{const r=compiled.run('encode',[x]).value;if(r.tag!=='some')throw Error('Encoding failed');return storyStructure(r.value);});
 const mean=k=>rows.reduce((a,r)=>a+r[k],0)/rows.length;
 return {stories:rows.length,meanWords:mean('words'),maxWords:Math.max(...rows.map(r=>r.words)),
  meanCharacters:mean('characters'),meanClauses:mean('clauses'),
  minClauseWords:Math.min(...rows.map(r=>r.minClauseWords)),maxClauseWords:Math.max(...rows.map(r=>r.maxClauseWords)),
  distinctWordFraction:mean('distinctWordFraction'),distinctOpeningFraction:mean('distinctOpeningFraction'),
  duplicateClauseFraction:mean('duplicateClauseFraction'),worstDuplicateClauseFraction:Math.max(...rows.map(r=>r.duplicateClauseFraction))};
}
export function layoutKind(cert){
 if(cert.scheme==='distinct-sentence-partial-permutation+spread')return 'distinct-fixed-blocks';
 if(cert.scheme==='full-radix-positional-sentence-blocks')return 'fixed-blocks';
 if(cert.scheme==='exact-length+affine-bijection+optional-spread')return 'fixed-total-length';
 return 'variable';
}
// Policy is deliberately finite and predeclared. Minimise Compact length
// first. Among candidates within 0.015 of the best weighted proxy, prefer
// easy segmentation, then fewer boundary duplicates. For Quirky, choose
// quality first, but prefer a proof of non-repetition within 0.01 of best.
// A uniform fixed block is not inherently more memorable.
export function chooseStructured(rows,track){
 if(!['compact','quirky'].includes(track.id)||!rows.length||rows.some(r=>!Number.isFinite(r.selectionScore)||!Number.isSafeInteger(r.maxWords32)||r.maxWords32>track.maxWords32||!Number.isFinite(r.boundary.worstDuplicateClauseFraction)))throw Error('Invalid structured selection');
 let pool=[...rows];
 if(track.id==='compact'){
  const shortest=Math.min(...pool.map(r=>r.maxWords32));pool=pool.filter(r=>r.maxWords32===shortest);
  const baseline=pool.find(r=>r.name==='baseline');
  // Avoid a layout that makes the fixed low-entropy public boundaries
  // substantially more repetitive than the equally short incumbent.
  if(baseline)pool=pool.filter(r=>r.boundary.worstDuplicateClauseFraction<=Math.max(.25,baseline.boundary.worstDuplicateClauseFraction));
 }
 const best=Math.max(...pool.map(r=>r.selectionScore)),tolerance=track.id==='compact'?.015:.01;
 pool=pool.filter(r=>r.selectionScore>=best-tolerance);
 function preference(r){
  if(track.id==='quirky')return r.layout==='distinct-fixed-blocks'?1:0;
  return r.layout==='distinct-fixed-blocks'?3:r.layout==='fixed-blocks'?2:r.layout==='fixed-total-length'?1:0;
 }
 return pool.sort((a,b)=>preference(b)-preference(a)||
  (track.id==='compact'?a.boundary.worstDuplicateClauseFraction-b.boundary.worstDuplicateClauseFraction:0)||
  b.selectionScore-a.selectionScore||a.maxWords32-b.maxWords32||a.id.localeCompare(b.id))[0];
}
