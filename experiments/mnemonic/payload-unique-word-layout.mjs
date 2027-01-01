// Experimental public-fixture adapter: grammatical ambiguity is permitted,
// but all possible parses must be exhausted before returning a unique payload.
// The frozen genome and original conservative adapter remain unchanged.
import {compileCountedGrammar} from './counted-grammar.mjs';
import {compileGenome} from './functional-genome.mjs';
import {verifyConstruction} from './functional-certificate.mjs';

// 23- and 24-word inputs have at most 265 and 351 two/three-word
// compositions respectively, so this budget exhausts every possible parse
// for the 256- and 264-bit payload sizes. Longer schedules fail closed if
// their grammar admits more than the same bounded number of parses.
export const MAX_PARSES=1024;
const NONE=()=>({tag:'none'});
export function resolvePayloads(words,rows,decode,{maxParses=MAX_PARSES}={}){
 if(!Number.isSafeInteger(maxParses)||maxParses<1||maxParses>MAX_PARSES)throw Error('Invalid parse budget');
 if(!Array.isArray(words)||!words.length||words.length>1024||words.some(w=>typeof w!=='string'||!/^[a-z]{1,64}$/.test(w)))return {status:'invalid',parseCount:0};
 if(!Array.isArray(rows)||rows.length!==2||new Set(rows.map(r=>r.words)).size!==2||rows.some(r=>![2,3].includes(r.words)||typeof r.rankWords!=='function'))throw Error('Expected two- and three-word grammar rows');
 const n=words.length,edges=Array.from({length:n+1},()=>[]),ways=new Uint32Array(n+1);ways[n]=1;
 for(let i=n-1;i>=0;i--){
  for(const row of rows){
   const j=i+row.words;
   if(j>n||!ways[j]||row.rankWords(words.slice(i,j))===null)continue;
   edges[i].push(j);ways[i]=Math.min(maxParses+1,ways[i]+ways[j]);
  }
 }
 if(!ways[0])return {status:'invalid',parseCount:0};
 // Never return partial success after examining only some candidate parses.
 if(ways[0]>maxParses)return {status:'budget',parseCountLowerBound:maxParses+1};
 const valid=new Set();let examined=0,validParses=0;
 const stack=[{i:0,clauses:[]}];
 while(stack.length){
  const {i,clauses}=stack.pop();
  if(i===n){
   examined++;const r=decode(clauses.join(' '));
   if(r.tag==='some'){validParses++;valid.add(r.value);}
   else if(r.tag!=='none')throw Error('Unexpected decoder result');
   continue;
  }
  for(const j of edges[i]){
   const s=words.slice(i,j).join(' ');
   stack.push({i:j,clauses:[...clauses,s[0].toUpperCase()+s.slice(1)+'.']});
  }
 }
 if(examined!==ways[0])throw Error('Incomplete parse enumeration');
 const counts={parseCount:examined,validParses,distinctPayloads:valid.size};
 if(valid.size===1)return {status:'unique-payload',...counts,payload:valid.values().next().value};
 return {status:valid.size?'payload-ambiguous':'no-valid-payload',...counts};
}
export function createPayloadUniqueWordLayout(genome,{maxParses=MAX_PARSES,checksumBits=32}={}){
 const cert=verifyConstruction(genome);
 if(cert.status!=='construction-verified'||![8,16,24,32].includes(checksumBits)||cert.checksumBits!==checksumBits||cert.scheme!=='mixed-width-distinct-permutation+spread'||genome.resources.sentences.length!==1||cert.shortWords!==2||cert.longWords!==3)throw Error('Certified two/three-word mixed construction required');
 if(!Number.isSafeInteger(maxParses)||maxParses<1||maxParses>MAX_PARSES)throw Error('Invalid parse budget');
 const s=genome.resources.sentences[0],rows=compileCountedGrammar(s.id,s.graph).rows.filter(r=>r.words===2||r.words===3);
 const allowed=new Set(cert.sizes.map(s=>s.maxWords)),c=compileGenome(genome);
 function inspect(text,{maxParses:limit=maxParses}={}){
  if(!Number.isSafeInteger(limit)||limit<1||limit>maxParses)throw Error('Invalid per-call parse budget');
  if(typeof text!=='string'||text.length>65536||!/^[A-Za-z \t\r\n]+$/.test(text))return {status:'invalid',parseCount:0};
  const words=text.trim().toLowerCase().split(/[ \t\r\n]+/);
  if(!allowed.has(words.length))return {status:'invalid',parseCount:0};
  return resolvePayloads(words,rows,t=>c.run('decode',[t]).value,{maxParses:limit});
 }
 return Object.freeze({inspect,decode(text){const r=inspect(text);return r.status==='unique-payload'?{tag:'some',value:r.payload}:NONE();}});
}
