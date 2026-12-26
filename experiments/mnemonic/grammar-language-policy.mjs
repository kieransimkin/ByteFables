// Exact finite-language containment over acyclic deterministic token graphs.
// A research reference language is a declared grammar, not all of English.
import { compileCountedGrammar } from './counted-grammar.mjs';
import { graphDefinition } from './conditional-profiles.mjs';
import { denseAbsurdGraph } from './dense-absurd.mjs';
import { denseDiligentGraph } from './dense-diligent.mjs';
import { reviewedAbsurdGraph,reviewedDiligentGraph } from './reviewed-source.mjs';
import { imageryGraph } from './functional-founders.mjs';
import { corpusPackReferences } from './corpus-source-packs.mjs';

export const LANGUAGE_POLICIES=Object.freeze(['reference','valency','open']);
const clone=x=>JSON.parse(JSON.stringify(x));
const MAX_WORK=2000000,MAX_STATES=50000;
const LARGE_WORK=8000000;
function indexGraph(graph){
 compileCountedGrammar('language-check',graph);
 const nodes=new Map();
 for(const [id,node] of Object.entries(graph.nodes)){
  const transitions=new Map();
  for(const e of node.edges)for(const w of e.words)transitions.set(w,e.to);
  nodes.set(id,{accept:node.accept,transitions});
 }
 return {start:graph.start,nodes};
}
let cached;
function references(){
 if(!cached){
  cached=[
   {id:'absurd-conditional',style:'absurd',graph:graphDefinition('absurd-conditional-en-gb')},
   {id:'absurd-dense',style:'absurd',graph:denseAbsurdGraph()},
   {id:'diligent-conditional',style:'diligent',graph:graphDefinition('diligent-conditional-en-gb')},
   {id:'diligent-dense',style:'diligent',graph:denseDiligentGraph()},
   {id:'absurd-reviewed-v1',style:'absurd',graph:reviewedAbsurdGraph()},
   {id:'diligent-reviewed-v1',style:'diligent',graph:reviewedDiligentGraph()},
   {id:'imagery',style:'imagery',graph:imageryGraph()}
  ].map(r=>({...r,index:indexGraph(r.graph)}));
 }
 return cached;
}
const externalIndexes=new WeakMap();
function allReferences(pack){
 if(!pack)return references();
 if(!externalIndexes.has(pack))externalIndexes.set(pack,corpusPackReferences(pack).map(r=>({...r,index:indexGraph(r.graph)})));
 return [...references(),...externalIndexes.get(pack)];
}
function applicable(id,refs=references()){
 // A strict valency resource can only shrink or reorder its own declared
 // language. It cannot silently broaden into another same-style reference.
 if(typeof id==='string'&&/^corpus-(absurd|diligent)-valency-/.test(id))return refs.filter(r=>r.id===id);
 const kind=id==='absurd'||id==='dense-absurd'||id==='reviewed-absurd'||id?.startsWith('corpus-absurd-')?'absurd':id==='diligent'||id==='dense-diligent'||id==='reviewed-diligent'||id?.startsWith('corpus-diligent-')?'diligent':id==='imagery'?'imagery':null;
 return kind?refs.filter(r=>r.style===kind):refs;
}
export function referenceGraphs(id=null,pack=null){
 return applicable(id,allReferences(pack)).map(({id,style,graph})=>({id,style,graph:clone(graph)}));
}
function containsIndexed(candidate,refs,{maxWork=MAX_WORK,maxStates=MAX_STATES,large=false}={}){
 if(!refs.length)throw Error('No reference languages');
 if(!Number.isSafeInteger(maxWork)||maxWork<1||maxWork>(large?LARGE_WORK:MAX_WORK)||!Number.isSafeInteger(maxStates)||maxStates<1||maxStates>MAX_STATES)throw Error('Invalid language inclusion budget');
 const seen=new Set();let work=0,states=0;
 const charge=n=>{work+=n;if(work>maxWork)throw Error('Language inclusion work budget exceeded');};
 // Exact structural equivalence of suffix languages, using shared interned
 // IDs instead of probabilistic hashes. Compute lazily only for single
 // reference checks; union containment retains the original algorithm.
 const intern=new Map(),memo=new WeakMap();
 function suffix(index,id){
  if(!memo.has(index))memo.set(index,new Map());
  const m=memo.get(index);if(m.has(id))return m.get(id);
  const n=index.nodes.get(id),byDest=new Map();
  // Resolve each distinct child once, not once per token.
  const children=new Map();
  for(const [w,to] of n.transitions){
   charge(1);
   if(!children.has(to))children.set(to,suffix(index,to));
   const d=children.get(to);
   if(!byDest.has(d))byDest.set(d,[]);
   byDest.get(d).push(w);
  }
  const key=JSON.stringify([n.accept,[...byDest].sort((a,b)=>a[0]-b[0]).map(([d,ws])=>[d,ws.sort()])]);
  if(!intern.has(key))intern.set(key,intern.size);
  const value=intern.get(key);m.set(id,value);return value;
 }
 // Candidate nodes and all live reference nodes reached by the same prefix.
 // Each product state has one deterministic continuation per token.
 function visit(id,live){
  const key=JSON.stringify([id,live]);if(seen.has(key))return null;
  if(++states>maxStates)throw Error('Language inclusion state budget exceeded');
  const node=candidate.nodes.get(id);
  if(node.accept&&!live.some(([i,r])=>refs[i].nodes.get(r).accept))return [];
  const grouped=new Map();
  for(const [word,to] of node.transitions){
   charge(1+live.length);
   const next=[];
   for(const [i,r] of live){
    const dst=refs[i].nodes.get(r).transitions.get(word);
    if(dst!==undefined)next.push([i,dst]);
   }
   const k=JSON.stringify([to,next]);
   // All words in a group have the same continuation in every automaton.
   if(!grouped.has(k))grouped.set(k,{word,to,next});
  }
  for(const {word,to,next} of grouped.values()){
   const witness=visit(to,next);if(witness!==null)return [word,...witness];
  }
  seen.add(key);return null;
 }
 // Opt-in large-profile fast path: equal canonical suffix identities
 // constitute an exact language equality proof. If unequal, fall back
 // to ordinary inclusion and preserve counterexample generation.
 if(large&&refs.length===1&&suffix(candidate,candidate.start)===suffix(refs[0],refs[0].start))return {included:true,witness:null,states:0,work,method:'exact-suffix-equivalence'};
 const witness=visit(candidate.start,refs.map((r,i)=>[i,r.start]));
 return {included:witness===null,witness:witness===null?null:witness.join(' '),states,work};
}
export function checkLanguageInclusion(candidate,references,options={}){
 return containsIndexed(indexGraph(candidate),references.map(indexGraph),options);
}
function accepts(ref,tokens){
 let at=ref.start;
 for(const w of tokens){
  at=ref.nodes.get(at).transitions.get(w);if(at===undefined)return false;
 }
 return ref.nodes.get(at).accept;
}
function acceptsStory(text,indexes){
 if(typeof text!=='string'||!text.endsWith('.'))return false;
 return text.slice(0,-1).split('. ').every(s=>{
  if(!/^[A-Z][a-z]*(?: [a-z]+)*$/.test(s))return false;
  const tokens=s.toLowerCase().split(' ');
  return indexes.some(index=>accepts(index,tokens));
 });
}
export function referenceStoryAccepted(text,pack=null,policy='reference'){
 const refs=allReferences(pack).filter(r=>policy!=='valency'||/^corpus-(absurd|diligent)-valency-/.test(r.id));
 return acceptsStory(text,refs.map(r=>r.index));
}
// In valency-only experiments sampled output must use the actual candidate
// grammar resources, not just an arbitrary broad reference or pack union.
export function candidateStoryValidator(genome,pack,policy){
 if(policy==='open')return null;
 if(policy==='reference')return text=>referenceStoryAccepted(text,pack);
 if(policy!=='valency')throw Error('Unknown language policy');
 const indexes=genome.resources.sentences.map(s=>indexGraph(s.graph));
 return text=>acceptsStory(text,indexes);
}
export function qualifyLanguage(genome,policy='reference',pack=null,{largeProof=false}={}){
 if(!LANGUAGE_POLICIES.includes(policy)||typeof largeProof!=='boolean')throw Error('Unknown language policy or proof option');
 if(policy==='open')return {status:'open-research',resources:[]};
 const resources=[];
 try{
  if(!Array.isArray(genome?.resources?.sentences)||genome.resources.sentences.length>16)throw Error('Invalid sentence resources');
  if(policy==='valency'&&(pack?.schema!=='BFL-corpus-packs/1'||!genome.resources.sentences.length))throw Error('Valency policy requires explicit v1 resources');
  for(const s of genome.resources.sentences){
   if(policy==='valency'&&!/^corpus-(absurd|diligent)-valency-/.test(s.id))throw Error('Non-valency resource in valency-only experiment');
   const refs=applicable(s.id,allReferences(pack)),result=containsIndexed(indexGraph(s.graph),refs.map(r=>r.index),(largeProof||genome.schema==='BFL/0-large')?{maxWork:LARGE_WORK,large:true}:{});
   if(!result.included)return {status:'rejected',reason:'Sentence outside declared reference language: '+result.witness,resource:s.id,witness:result.witness};
   resources.push({id:s.id,references:refs.map(r=>r.id),states:result.states,work:result.work});
  }
  return {status:'reference-qualified',resources,outputCheck:'sampled',scope:'all accepted paths of declared sentence resources'};
 }catch(error){return {status:'rejected',reason:String(error.message).slice(0,200)};}
}
// Union uses a deterministic product construction. Group tokens by their
// destination tuple instead of creating one node per word or sentence.
export function unionLanguage(a,b){
 const refs=[indexGraph(a),indexGraph(b)],nodes=Object.create(null),memo=new Map();let work=0;
 function visit(pair){
  const key=JSON.stringify(pair);if(memo.has(key))return memo.get(key);
  if(memo.size>=1024)throw Error('Union grammar exceeds node budget');
  const id='u'+memo.size;memo.set(key,id);
  const current=pair.map((k,i)=>k===null?null:refs[i].nodes.get(k));
  const node={accept:current.some(n=>n?.accept),edges:[]};nodes[id]=node;
  const tokens=new Set(current.flatMap(n=>n?[...n.transitions.keys()]:[])),groups=new Map();
  for(const w of [...tokens].sort()){
   if(++work>MAX_WORK)throw Error('Union work budget exceeded');
   const dest=current.map(n=>n?.transitions.get(w)??null),k=JSON.stringify(dest);
   if(!groups.has(k))groups.set(k,{dest,words:[]});groups.get(k).words.push(w);
  }
  for(const {dest,words} of groups.values())node.edges.push({words,to:visit(dest)});
  return id;
 }
 const start=visit(refs.map(r=>r.start)),out={start,nodes};
 compileCountedGrammar('language-union',out);return out;
}
// Prune a graph without ever inventing a new accepted path.
export function pruneLanguage(graph){
 const live=new Map(),nodes=Object.create(null);
 function visit(id){
  if(live.has(id))return live.get(id);
  // Input is an already validated acyclic graph or a deletion-only derivative.
  const n=graph.nodes[id],edges=n.edges.filter(e=>e.words.length&&visit(e.to)).map(e=>({words:[...e.words],to:e.to}));
  const ok=n.accept||edges.length>0;live.set(id,ok);
  if(ok)nodes[id]={accept:n.accept,edges};
  return ok;
 }
 if(!visit(graph.start))return null;
 const reachable=new Set();
 function walk(id){if(reachable.has(id))return;reachable.add(id);for(const e of nodes[id].edges)walk(e.to);}
 walk(graph.start);
 for(const id of Object.keys(nodes))if(!reachable.has(id))delete nodes[id];
 const out={start:graph.start,nodes};compileCountedGrammar('language-pruned',out);return out;
}
export function mutateReferenceLanguage(genome,rand,pack=null){
 const out=clone(genome),sentences=out.resources.sentences;
 if(!sentences.length)return out;
 const s=sentences[rand(sentences.length)],mode=rand(3);
 if(mode===0){
  // Add all or a pruned portion of an approved same-style language.
  const refs=applicable(s.id,allReferences(pack));if(!refs.length)throw Error('No declared reference for resource '+s.id);
  const donor=clone(refs[rand(refs.length)].graph);
  if(rand(2)){
   const edges=Object.values(donor.nodes).flatMap(n=>n.edges).filter(e=>e.words.length>1);
   if(edges.length){const e=edges[rand(edges.length)];e.words=e.words.filter((_,i)=>i%2===0);}
  }
  s.graph=unionLanguage(s.graph,donor);
 }else{
  // Toggle off a terminal or remove a branch; never toggle on acceptance.
  const nodes=Object.entries(s.graph.nodes).filter(([id,n])=>id!==s.graph.start&&(n.accept||n.edges.length)||id===s.graph.start&&n.edges.length>1);
  if(!nodes.length)return out;
  const [,node]=nodes[rand(nodes.length)];
  if(node.accept&&(mode===1||!node.edges.length))node.accept=false;
  else if(node.edges.length)node.edges.splice(rand(node.edges.length),1);
  const next=pruneLanguage(s.graph);
  if(!next)return clone(genome);
  s.graph=next;
 }
 return out;
}
