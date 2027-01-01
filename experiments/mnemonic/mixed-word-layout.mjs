// Conservative punctuation-free adapter: unique grammatical segmentation
// is required BEFORE checksum validation. Never guess among alternatives.
import {compileCountedGrammar} from './counted-grammar.mjs';
import {compileGenome,canonicalSentence} from './functional-genome.mjs';
import {verifyConstruction} from './functional-certificate.mjs';
export function uniqueSegmentation(words,rows){
 if(!Array.isArray(words)||!words.length||words.length>1024||words.some(w=>typeof w!=='string'||!/^[a-z]{1,64}$/.test(w)))return {status:'invalid'};
 const n=words.length,ways=new Uint8Array(n+1),next=new Int16Array(n+1);ways[n]=1;
 for(let i=n-1;i>=0;i--){
  for(const row of rows){
   const j=i+row.words;if(j>n||!ways[j]||row.rankWords(words.slice(i,j))===null)continue;
   if(!ways[i]&&ways[j]===1)next[i]=j;
   ways[i]=Math.min(2,ways[i]+ways[j]);
  }
 }
 if(ways[0]!==1)return {status:ways[0]?'ambiguous':'invalid'};
 const clauses=[];for(let i=0;i<n;i=next[i]){
  const s=words.slice(i,next[i]).join(' ');clauses.push(s[0].toUpperCase()+s.slice(1)+'.');
 }
 return {status:'unique',canonical:clauses.join(' ')};
}
export function createMixedWordLayout(genome,{checksumBits=32}={}){
 const cert=verifyConstruction(genome);
 if(cert.status!=='construction-verified'||![8,16,24,32].includes(checksumBits)||cert.checksumBits!==checksumBits||cert.scheme!=='mixed-width-distinct-permutation+spread'||genome.resources.sentences.length!==1)throw Error('Certified single-grammar mixed construction required');
 const s=genome.resources.sentences[0],rows=compileCountedGrammar(s.id,s.graph).rows.filter(r=>r.words===cert.shortWords||r.words===cert.longWords);
 const allowed=new Set(cert.sizes.map(s=>s.maxWords)),c=compileGenome(genome);
 function inspect(text){
  if(typeof text!=='string'||text.length>65536||!/^[A-Za-z \t\r\n]+$/.test(text))return {status:'invalid'};
  const words=text.trim().toLowerCase().split(/[ \t\r\n]+/);
  return allowed.has(words.length)?uniqueSegmentation(words,rows):{status:'invalid'};
 }
 return Object.freeze({inspect,wordsOnly(text){
  if(!canonicalSentence(text)||c.run('decode',[text]).value.tag!=='some')return null;
  const flat=text.toLowerCase().replaceAll('.',''),r=inspect(flat);
  return r.status==='unique'&&r.canonical===text?flat:null;
 },decode(text){const r=inspect(text);return r.status==='unique'?c.run('decode',[r.canonical]).value:{tag:'none'};}});
}
