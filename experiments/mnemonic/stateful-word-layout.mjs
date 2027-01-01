// Research-only, fail-closed recovery from words of certified stateful stories.
import assert from 'node:assert/strict';
import {compileCountedGrammar} from './counted-grammar.mjs';
import {compileGenome} from './functional-genome.mjs';
import {verifyConstruction} from './functional-certificate.mjs';

export const MAX_PARSES=1024;
export const MAX_CLAUSE_WORDS=64;
const MAX_ROW_EDGES=16*MAX_CLAUSE_WORDS;
const validWidth=w=>Number.isSafeInteger(w)&&w>=1&&w<=MAX_CLAUSE_WORDS;
const NONE=()=>({tag:'none'});
const word=w=>typeof w==='string'&&/^[a-z]{1,64}$/.test(w);
function budget(n){if(!Number.isSafeInteger(n)||n<1||n>MAX_PARSES)throw Error('Invalid parse budget');}
const clause=ws=>{const s=ws.join(' ');return s[0].toUpperCase()+s.slice(1)+'.';};

// The grammar transition and phase state are part of the parse, not inferred
// afterwards from an unrestricted segmentation. Count all live paths before
// evaluating any checksum. A saturated count cannot lead to partial success.
export function resolveStateful(words,machine,decode,{maxParses=MAX_PARSES}={}){
 budget(maxParses);
 if(!Array.isArray(words)||!words.length||words.length>64||!words.every(word))return {status:'invalid',parseCount:0};
 if(!Array.isArray(machine)||!machine.length||machine.length>160||typeof decode!=='function')throw Error('Invalid stateful parser');
 for(const s of machine){
  if(typeof s.accept!=='boolean'||!Array.isArray(s.edges)||s.edges.length>MAX_ROW_EDGES)throw Error('Invalid parser state');
  for(const e of s.edges)if(!Number.isSafeInteger(e.to)||e.to<0||e.to>=machine.length||!validWidth(e.row?.words)||typeof e.row.rankWords!=='function')throw Error('Invalid parser edge');
 }
 const n=words.length,m=machine.length;
 const ways=Array.from({length:n+1},()=>new Uint32Array(m));
 const next=Array.from({length:n},()=>Array.from({length:m},()=>[]));
 const memo=new Map();
 function matches(row,i){
  if(!memo.has(row))memo.set(row,new Map());
  const map=memo.get(row);
  if(!map.has(i))map.set(i,row.rankWords(words.slice(i,i+row.words))!==null);
  return map.get(i);
 }
 for(let s=0;s<m;s++)ways[n][s]=Number(machine[s].accept);
 for(let i=n-1;i>=0;i--)for(let s=0;s<m;s++){
  for(const e of machine[s].edges){
   const j=i+e.row.words;
   if(j>n||!ways[j][e.to]||!matches(e.row,i))continue;
   next[i][s].push({j,to:e.to});
   ways[i][s]=Math.min(maxParses+1,ways[i][s]+ways[j][e.to]);
  }
 }
 if(!ways[0][0])return {status:'invalid',parseCount:0};
 if(ways[0][0]>maxParses)return {status:'budget',parseCountLowerBound:maxParses+1};
 let examined=0,validParses=0;const valid=new Set(),stack=[{i:0,state:0,clauses:[]}];
 while(stack.length){
  const {i,state,clauses}=stack.pop();
  if(i===n){
   assert.ok(machine[state].accept);examined++;
   const r=decode(clauses.join(' '));
   if(r?.tag==='some'){assert.equal(typeof r.value,'string');validParses++;valid.add(r.value);}
   else if(r?.tag!=='none')throw Error('Unexpected decoder result');
   continue;
  }
  for(const {j,to} of next[i][state])stack.push({i:j,state:to,clauses:[...clauses,clause(words.slice(i,j))]});
 }
 assert.equal(examined,ways[0][0]);
 const counts={parseCount:examined,validParses,distinctPayloads:valid.size};
 if(valid.size===1)return {status:'unique-payload',...counts,payload:valid.values().next().value};
 return {status:valid.size?'payload-ambiguous':'no-valid-payload',...counts};
}
export function createStatefulWordLayout(genome,{maxParses=MAX_PARSES}={}){
 budget(maxParses);
 const c=compileGenome(genome),cert=verifyConstruction(genome);
 if(cert.status!=='construction-verified'||cert.scheme!=='exact-length+affine-bijection+optional-spread'||![8,16,24,32].includes(cert.checksumBits))throw Error('Certified exact-length construction required');
 const story=genome.resources.stories.find(s=>s.id==='story');
 if(!story)throw Error('Missing story');
 const grammars=new Map(genome.resources.sentences.map(s=>[s.id,compileCountedGrammar(s.id,s.graph).rows]));
 const machine=story.states.map(s=>({accept:s.accept,edges:s.edges.flatMap(e=>grammars.get(e.grammar).filter(r=>r.words<=e.maxWords).map(row=>({row,to:e.to})))}));
 if(machine.some(s=>s.edges.some(e=>!validWidth(e.row.words))))throw Error('Unsupported clause width');
 const allowed=new Set(cert.sizes.filter(s=>[32,33].includes(s.size)).map(s=>s.maxWords));
 if(allowed.size!==2||[...allowed].some(w=>w>64))throw Error('Unsupported primary schedule');
 function inspect(text,{maxParses:limit=maxParses}={}){
  budget(limit);if(limit>maxParses)throw Error('Per-call budget exceeds configured limit');
  if(typeof text!=='string'||text.length>65536||!/^[A-Za-z \t\r\n]+$/.test(text))return {status:'invalid',parseCount:0};
  const words=text.trim().toLowerCase().split(/[ \t\r\n]+/);
  if(!allowed.has(words.length))return {status:'invalid',parseCount:0};
  return resolveStateful(words,machine,t=>c.run('decode',[t]).value,{maxParses:limit});
 }
 return Object.freeze({inspect,decode(text){const r=inspect(text);return r.status==='unique-payload'?{tag:'some',value:r.payload}:NONE();}});
}
