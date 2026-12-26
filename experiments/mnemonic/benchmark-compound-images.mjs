// Exact density/quality ablation and blind review task export. All payloads
// and sentence samples are internal, public research fixtures.
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {compileCountedGrammar} from './counted-grammar.mjs';
import {corpusPackReferences,corpusFounders} from './corpus-source-packs.mjs';
import {checkLanguageInclusion,qualifyLanguage,candidateStoryValidator} from './grammar-language-policy.mjs';
import {makeBandSeed} from './prefix-bands.mjs';
import {verifyConstruction} from './functional-certificate.mjs';
import {compileGenome,validateCandidate,syntheticFixtures} from './functional-genome.mjs';
import {scoreGenomeQuality} from './quality-fitness.mjs';
import {validateLexicalEvidence} from './lexical-fitness.mjs';
import {atomicWriteJSON} from './evolution-checkpoint.mjs';
const [basePath,packPath,evidencePath,ensemblePath,reviewPath,keyPath]=process.argv.slice(2);
if(!keyPath)throw Error('Usage: benchmark-compound-images.mjs captions.json compounds.json evidence.json ensemble.json review.json key.json');
const read=p=>JSON.parse(readFileSync(p,'utf8')),hash=x=>createHash('sha256').update(x).digest('hex'),sha=p=>hash(readFileSync(p));
const base=read(basePath),pack=read(packPath),evidence=validateLexicalEvidence(read(evidencePath)),ensemble=read(ensemblePath);
if(pack.provenance.captionPackSha256!==sha(basePath)||JSON.stringify(pack.provenance)!==JSON.stringify(evidence.provenance)||ensemble.schema!=='BFL-specialist-ensemble/0')throw Error('Mismatched role-capacity artifacts');
const prior=new Map(corpusPackReferences(base).map(r=>[r.id,r])),refs=new Map(corpusPackReferences(pack).map(r=>[r.id,r]));
const profiles=new Map(pack.profiles.map(p=>[p.id,p]));
const model=ensemble.surfaceModel;model.corpusPacks=pack;model.lexicalEvidence=evidence;
const fixtures=syntheticFixtures(3,0x5343454e),objectives=['absurd','coherent','cool','vivid','familiarity','phonetic'];
const results=[],review=new Map(),perProfile=16;
function log2(x){const s=x.toString(2),n=Math.min(52,s.length);return s.length-n+Math.log2(parseInt(s.slice(0,n),2));}
function capacityThrough(rows,W){
 const counts=[1n];let total=0n;
 for(let w=1;w<=W;w++){
  let c=0n;for(const r of rows)if(r.words<=w)c+=r.capacity*counts[w-r.words];
  counts.push(c);total+=c;
 }
 return total;
}
// Exact rejection sampling over the SHA-256 counter stream. No selection
// by the current quality model. De-duplicate within each profile.
function reviewSamples(id,row){
 const seen=new Set(),domain=1n<<256n,cut=domain-domain%row.capacity;
 if(row.capacity<BigInt(perProfile))throw Error('Insufficient review language');
 for(let i=0;seen.size<perProfile;i++){
  const r=BigInt('0x'+hash('BFL-scene-review-v0:'+id+':'+i));if(r>=cut)continue;
  const k=r%row.capacity;if(seen.has(k))continue;seen.add(k);
  const ws=row.unrankWords(k),text=ws[0][0].toUpperCase()+ws[0].slice(1)+' '+ws[1]+'.';
  if(row.rankWords(ws)!==k)throw Error('Review rank mismatch');
  const key=hash('BFL-scene-review-text-v0:'+text).slice(0,24);
  if(!review.has(key))review.set(key,{id:key,text,assignments:[]});
  const entry=review.get(key);if(entry.text!==text)throw Error('Review ID collision');
  entry.assignments.push({profile:id,rank:k.toString()});
 }
}
for(const f of corpusFounders(pack)){
 const tier=f.id.includes('familiar')?'familiar':'wide',baseline='corpus-absurd-valency-compact-caption-hybrid-'+tier+'-v6';
 const reference=refs.get(f.id),p=profiles.get(f.id),old=prior.get(baseline);
 const predecessor=f.id.includes('-fusion-')?'corpus-absurd-valency-compact-image-theme-'+tier+'-v8':f.id.includes('-theme-')?'corpus-absurd-valency-compact-image-compound-'+tier+'-v8':baseline;
 if(f.id===baseline&&JSON.stringify(old.graph)!==JSON.stringify(reference.graph))throw Error('Old rank order changed');
 for(const r of [old,refs.get(predecessor)]){
  const inclusion=checkLanguageInclusion(r.graph,[reference.graph]);
  if(!inclusion.included)throw Error('Overlay lost a declared path '+f.id+': '+inclusion.witness);
 }
 const grammar=compileCountedGrammar(f.id,reference.graph),tokens=new Set(Object.values(reference.graph.nodes).flatMap(n=>n.edges.flatMap(e=>e.words)));
 if([...tokens].some(w=>!Object.hasOwn(evidence.words,w)))throw Error('Missing lexical evidence for '+f.id);
 const two=grammar.rows.find(r=>r.words===2);reviewSamples(f.id,two);
 const C24=capacityThrough(grammar.rows,24),bounds=[];
 // Solve the exact required number of TWO-WORD paths while holding all
 // longer length classes fixed. This is a language capacity calculation,
 // not an estimate of a particular lexicon's feasibility.
 function neededPairs(bits){
  const target=1n<<BigInt(bits),rows=grammar.rows.map(r=>({...r}));
  const row=rows.find(r=>r.words===2),existing=row.capacity;
  let lo=0n,hi=1n<<BigInt(Math.ceil(bits/12));
  while(lo<hi){const mid=(lo+hi)/2n;row.capacity=mid;
   if(capacityThrough(rows,24)>=target)hi=mid;else lo=mid+1n;}
  return {requiredPairs:lo.toString(),additionalPairs:(lo>existing?lo-existing:0n).toString()};
 }
 const requirements={fullChecksum:neededPairs(288),shortChecksum:neededPairs(264)};
 for(const checkBytes of [4,1]){
  const g=makeBandSeed(f.build().resources,{checkBytes,expandedResources:p.syntax==='compact-v4'}),cert=verifyConstruction(g),c=compileGenome(g);
  if(cert.status!=='construction-verified'||qualifyLanguage(g,'valency',pack).status!=='reference-qualified')throw Error(f.id+': '+JSON.stringify(cert));
  const valid=candidateStoryValidator(g,pack,'valency'),report=validateCandidate(g,{fixtures,validateStory:valid});
  if(report.status!=='tested')throw Error(f.id+': '+JSON.stringify(report));
  const quality=scoreGenomeQuality(g,model,fixtures,objectives),texts=fixtures.filter(x=>x.length===64).map(x=>c.run('encode',[x]).value.value);
  let clauses=0,short=0;
  for(const text of texts)for(const s of text.split('. ')){clauses++;if(s.split(' ').length===2)short++;}
  bounds.push({checksumBits:checkBytes*8,sizes:cert.sizes.map(r=>({size:r.size,maxWords:r.maxWords,sampledMax:report.bySize[r.size].maxWords})),tests:report.tests,
   quality:quality.objectiveValues,shortClauseFraction:short/clauses,example:texts.at(-1)});
 }
 // Independently calculate the exact union increment per distinct root.
 // Never materialise millions of individual two-word pairs.
 const oldGrammar=compileCountedGrammar(old.id,old.graph),originalTwo=oldGrammar.rows.find(r=>r.words===2);
 const root=new Map(),accepted=new Map(),extra=new Map();
 for(const e of old.graph.nodes[old.graph.start].edges)for(const w of e.words)root.set(w,e.to);
 for(const id of new Set(root.values())){
  const set=new Set();
  for(const e of old.graph.nodes[id].edges)if(old.graph.nodes[e.to].accept)for(const w of e.words)set.add(w);
  accepted.set(id,set);
 }
 const groups=p.extraPairs??[];
 for(const [i,g] of groups.entries())for(const w of g.first){
  if(!extra.has(w))extra.set(w,[]);extra.get(w).push(i);
 }
 const parts=new Map();
 for(const [w,indices] of extra){
  const dest=root.get(w)??null,k=JSON.stringify([dest,indices]);
  if(!parts.has(k))parts.set(k,{dest,indices,n:0});parts.get(k).n++;
 }
 let distinct=0n,added=0n;
 for(const {dest,indices,n} of parts.values()){
  const seconds=new Set(indices.flatMap(i=>groups[i].second)),prior=accepted.get(dest)??new Set();
  distinct+=BigInt(n)*BigInt(seconds.size);
  added+=BigInt(n)*BigInt([...seconds].filter(w=>!prior.has(w)).length);
 }
 if(two.capacity!==originalTwo.capacity+added)throw Error('Overlay union count mismatch');
 for(const r of grammar.rows.filter(r=>r.words!==2))if(oldGrammar.rows.find(x=>x.words===r.words)?.capacity!==r.capacity)throw Error('Longer language cardinality changed');
 if(grammar.rows.length!==oldGrammar.rows.length)throw Error('Unexpected length class');
 const proposed=groups.reduce((n,g)=>n+BigInt(g.first.length)*BigInt(g.second.length),0n);
 results.push({id:f.id,baseline,predecessor,tokens:tokens.size,twoWordCapacity:two.capacity.toString(),requirements,overlay:{proposed:proposed.toString(),distinct:distinct.toString(),added:added.toString(),duplicateProposals:(proposed-distinct).toString(),existingPairs:(distinct-added).toString()},
  sentenceCapacities:grammar.rows.map(r=>({words:r.words,capacity:r.capacity.toString()})),capacity24:C24.toString(),bits24:log2(C24),gapTo288:288-log2(C24),bounds});
}
const rows=[...review.values()].sort((a,b)=>hash('review-order:'+a.id).localeCompare(hash('review-order:'+b.id)));
const provenance={packSha256:sha(packPath),evidenceSha256:sha(evidencePath),sampleMethod:'deterministic SHA-256 rejection sample of exact two-word ranks',perProfile};
const key={schema:'BFL-scene-review-key/0',provenance,rows:rows.map(({id,assignments})=>({id,assignments}))};
const tasks={schema:'BFL-scene-blind-review/0',provenance:{packSha256:provenance.packSha256},instructions:'Read each independent two-word clause. Intentional personification is allowed. Captions may be intentional noun phrases rather than complete sentences. Rate naturalness within the apparent form and word sense, ease of visualising a distinctive scene, and perceived distinctiveness on 0–4 scales (0 very low, 4 very high), or leave null if unsure. Add an optional comment. Do not infer actual memorability from these ratings. Do not consult the separate research key until rating is complete.',
 rows:rows.map(({id,text})=>({id,text,ratings:{naturalness:null,vividness:null,distinctiveness:null},comment:''}))};
atomicWriteJSON(reviewPath,tasks);key.provenance.tasksSha256=sha(reviewPath);atomicWriteJSON(keyPath,key);
console.log(JSON.stringify({schema:'BFL-compound-benchmark/0',provenance,results,reviewTasks:rows.length,reviewAssignments:rows.reduce((n,r)=>n+r.assignments.length,0),
 warning:'Hybrid noun phrases, clauses and speculative design labels. Exact union counts; no evidence of human memory or security equivalence.'},null,2));
