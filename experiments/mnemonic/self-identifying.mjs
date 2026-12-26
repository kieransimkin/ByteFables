// BFM1 experimental public/synthetic data only; NOT a secret backup.
// The immutable manifest assigns the first word to exactly one profile.
// Payload size is encoded in a disjoint global story-rank interval.
import { readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { graphDefinition } from './conditional-profiles.mjs';
import { pronunciationGraph } from './phonetic.mjs';
import { compileCountedGrammar } from './counted-grammar.mjs';
import { makeAlternatingPack, rankMachineStory, unrankMachineStory } from './alternating.mjs';
const sha256=s=>createHash('sha256').update(s).digest('hex');
const manifest=JSON.parse(readFileSync(new URL('./self-identifying-v1.json',import.meta.url),'utf8'));
export const MANIFEST_SHA256='146bd1d5ae8257af9fc24801101f58ac8170a1b22a3d0da716b1e49f1d7e1d3f';
if(sha256(JSON.stringify(manifest))!==MANIFEST_SHA256)throw Error('Frozen BFM1 manifest changed');
export const SELF_IDENTIFYING_IDS=Object.freeze(manifest.profiles.map(p=>p.id));
export const SELF_IDENTIFYING_SIZES=Object.freeze([...manifest.payloadSizes]);
export function selfIdentifyingManifest(){return JSON.parse(JSON.stringify(manifest));}
function sourceGraph(style,mode){
 return mode==="conditional"?graphDefinition(style+"-conditional-en-gb"):pronunciationGraph(style,mode);
}

function firstWords(spec){return [...new Set(spec.nodes[spec.start].edges.flatMap(e=>e.words))].sort();}

function restrictFirst(spec,allowed){
 const permit=new Set(allowed),root=spec.start,nodes=Object.create(null);
 const edges=spec.nodes[root].edges.map(e=>({to:e.to,words:e.words.filter(w=>permit.has(w))})).filter(e=>e.words.length);
 if(!edges.length)throw Error("No first-word capacity");
 nodes[root]={accept:false,edges};
 function visit(k){
  if(Object.hasOwn(nodes,k))return;
  const n=spec.nodes[k];
  nodes[k]={accept:n.accept,edges:n.edges.map(e=>({to:e.to,words:[...e.words]}))};
  for(const e of n.edges)visit(e.to);
 }
 for(const e of edges)visit(e.to);
 return {start:root,nodes};
}

function makeProfile(def){
 const graphs=def.graphs.map(g=>({full:sourceGraph(g.style,def.mode),first:g.firstWords,hash:g.graphSha256}));
 const roots=new Set();
 for(const g of graphs){
  const all=new Set(firstWords(g.full));
  if(sha256(JSON.stringify(g.full))!==g.hash||!g.first.length||g.first.some(w=>!all.has(w)||roots.has(w)))throw Error("Invalid profile graph");
  for(const w of g.first)roots.add(w);
 }
 const full=graphs.map((g,i)=>compileCountedGrammar(def.id+"-full-"+i,g.full));
 const initial=graphs.map((g,i)=>compileCountedGrammar(def.id+"-first-"+i,restrictFirst(g.full,g.first)));
 const transition=(rows,to)=>rows.map(row=>({row,to}));
 let machine;
 if(def.alternating){
  const base=makeAlternatingPack(def.id,graphs[0].full,graphs[1].full);
  machine=[{accept:false,edges:[...transition(initial[0].rows,1),...transition(initial[1].rows,3)]},...base.machine.slice(1)];
 }else machine=[{accept:false,edges:transition(initial[0].rows,1)},{accept:true,edges:transition(full[0].rows,1)}];
 return {id:def.id,machine,firstWords:[...roots]};
}

function makeRankBands(sizes,checkBits){
 if(!Array.isArray(sizes)||!sizes.length||!Number.isSafeInteger(checkBits)||checkBits<0||checkBits>32)throw Error("Invalid framing");
 let offset=0n,prev=0;const bands=[];
 for(const size of sizes){
  if(!Number.isSafeInteger(size)||size<=prev||size>264)throw Error("Invalid ordered payload sizes");
  const target=1n<<BigInt(size*8+checkBits);
  bands.push({size,offset,target,end:offset+target});offset+=target;prev=size;
 }
 return bands;
}

function planToRankLimit(pack,limit){
 if(typeof limit!=="bigint"||limit<=0n||limit>(1n<<2145n))throw Error("Invalid rank limit");
 const states=pack.machine,byState=states.map(s=>[s.accept?1n:0n]);
 let capacity=0n;
 for(let w=1;w<=1024;w++){
   for(let s=0;s<states.length;s++){
     let count=0n;
     for(const {row,to} of states[s].edges)if(row.words<=w)count+=row.capacity*byState[to][w-row.words];
     byState[s].push(count);
   }
   capacity+=byState[0][w];
   if(capacity>=limit)return {pack,byState,counts:byState[0],capacity,maxWords:w};
 }
 throw Error("Insufficient story capacity");
}

function frameRank(bands,size,x){
 const b=bands.find(b=>b.size===size);
 if(!b||typeof x!=="bigint"||x<0n||x>=b.target)throw Error("Invalid frame integer");
 return b.offset+x;
}

function unframeRank(bands,rank){
 if(typeof rank!=="bigint"||rank<0n)throw Error("Invalid frame rank");
 const b=bands.find(b=>rank>=b.offset&&rank<b.end);
 if(!b)throw Error("Unallocated frame rank");
 return {size:b.size,integer:rank-b.offset};
}

function maxWordsForBand(p,band){
 let count=0n;for(let w=1;w<p.counts.length;w++){count+=p.counts[w];if(count>=band.end)return w;}
 throw Error("Band not covered");
}
export {makeRankBands,frameRank,unframeRank,planToRankLimit};
const bands=makeRankBands(manifest.payloadSizes,manifest.checksumBits);
const rootMap=new Map(),registry=new Map();
for(const def of manifest.profiles){
 const pack=makeProfile(def);
 for(const w of pack.firstWords){if(rootMap.has(w))throw Error('Overlapping profile prefixes');rootMap.set(w,def.id);}
 registry.set(def.id,{def,pack,plan:planToRankLimit(pack,bands.at(-1).end)});
}
function domain(def,size){return "BFM1:"+def.id+":"+size+":sha256-32:"+sha256(JSON.stringify(def))+"\n";}
function checksum(def,bytes){
 return createHash('sha256').update(domain(def,bytes.length),'ascii').update(bytes).digest().subarray(0,4);
}
export function selfIdentifyingBounds(id){
 const r=registry.get(id);if(!r)throw Error('Unknown BFM1 profile');
 return {id,firstWords:r.pack.firstWords.length,sizes:bands.map(b=>({size:b.size,maxWords:maxWordsForBand(r.plan,b)}))};
}
export function encodeSyntheticSentence(bytes,id='absurd-conditional-en-gb'){
 if(!(bytes instanceof Uint8Array)||!SELF_IDENTIFYING_SIZES.includes(bytes.length))throw Error('Unsupported payload size');
 const r=registry.get(id);if(!r)throw Error('Unknown BFM1 profile');
 const b=Buffer.from(bytes),x=BigInt('0x'+Buffer.concat([b,checksum(r.def,b)]).toString('hex'));
 return unrankMachineStory(r.plan,frameRank(bands,b.length,x));
}
export function decodeSyntheticSentence(text){
 if(typeof text!=='string'||text.length>65536)throw Error('Invalid BFM1 sentence');
 const match=/^([A-Z][a-z]*) /.exec(text);
 if(!match)throw Error('Invalid BFM1 opening word');
 const id=rootMap.get(match[1].toLowerCase()),r=registry.get(id);
 if(!r)throw Error('Unknown BFM1 opening word');
 const rank=rankMachineStory(r.plan,text);
 const {size,integer}=unframeRank(bands,rank);
 const frame=Buffer.from(integer.toString(16).padStart((size+4)*2,'0'),'hex'),b=frame.subarray(0,size);
 if(!checksum(r.def,b).equals(frame.subarray(size)))throw Error('BFM1 checksum mismatch');
 if(unrankMachineStory(r.plan,rank)!==text)throw Error('Noncanonical BFM1 sentence');
 return {profile:id,bytes:Uint8Array.from(b)};
}
