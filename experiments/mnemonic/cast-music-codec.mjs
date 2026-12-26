// Frozen song/cast experimental grammar. No web, learned model, or private
// source at decode time. Every name token is part of the actual word count.
import {compileCountedGrammar} from './counted-grammar.mjs';
import {makeBandSeed} from './prefix-bands.mjs';
import {canonicalSentence} from './functional-genome.mjs';
const WORD=/^[a-z]{1,64}$/,ID=/^[a-z][a-z0-9-]{0,63}$/;
const REQUIRED=['carlos-the-bat','go-faster-snail','bass-ben','kandi-boom','disco-ginge','rewind-the-cat','wob-wob-the-robot','the-amen-snake','flava-fish','granny-boom'];
const unique=xs=>[...new Set(xs)].sort();
function list(xs){
 if(!Array.isArray(xs)||!xs.length||xs.length>6000||xs.some(w=>typeof w!=='string'||!WORD.test(w))||new Set(xs).size!==xs.length)throw Error('Invalid cast word list');
 return [...xs];
}
function check(source,policy){
 if(source?.schema!=='BFL-cast-music-source/0'||policy?.schema!=='BFL-cast-scene-policy/0'||!Array.isArray(source.characters)||source.characters.length!==REQUIRED.length||
 !Array.isArray(source.songs)||source.songs.length>1000||!Array.isArray(policy.themes)||!Array.isArray(policy.special))throw Error('Invalid cast source');
 if(source.characters.map(c=>c.id).join(',')!==REQUIRED.join(','))throw Error('Required cast or order changed');
 const roots=new Set();
 for(const c of source.characters){
  if(!Array.isArray(c.tokens)||c.tokens.some(w=>typeof w!=='string'||!WORD.test(w)))throw Error('Invalid cast name tokens');
  // Repeated tokens in a name are allowed (Wob Wob). Validate separately.
  if(!ID.test(c.id)||typeof c.name!=='string'||!c.tokens.length||c.tokens.length>5||roots.has(c.tokens[0]))throw Error('Invalid cast character');
  roots.add(c.tokens[0]);
 }
 for(const s of source.songs){
  if(typeof s.title!=='string'||!s.title||!['Kieran Simkin','Bass Ben & Friends'].includes(s.artist)||!['forthcoming','site-future-date-passed','site-listed-released','site-listed-available'].includes(s.status)||
    typeof s.url!=='string'||!s.url.startsWith('https://kieransimkin.co.uk/')||!Array.isArray(s.motifs)||s.motifs.some(w=>typeof w!=='string'||!WORD.test(w)))throw Error('Invalid song record');
 }
}
export function compileCastResources(source,policy,{includeFuture=true,ensemble='free'}={}){
 check(source,policy);
 if(typeof includeFuture!=='boolean'||!['free','full-cast'].includes(ensemble))throw Error('Invalid cast variant');
 const selected=source.songs.filter(s=>includeFuture||!['forthcoming','site-future-date-passed'].includes(s.status));
 const used=new Map(),allVerbs=new Set(),themes=[];
 for(const t of policy.themes){
  if(!ID.test(t.id)||themes.some(x=>x.id===t.id))throw Error('Invalid theme');
  const approved=new Set(list(t.approvedMotifs)),words=[...list(t.objects)];
  for(const song of selected)if(song.theme===t.id)for(const w of song.motifs)if(approved.has(w)){
   words.push(w);
   const key=t.id+':'+w;
   if(!used.has(key))used.set(key,{theme:t.id,word:w,sources:[]});
   const row=used.get(key);
   if(!row.sources.some(x=>x.title===song.title&&x.artist===song.artist))row.sources.push({title:song.title,artist:song.artist,status:song.status,basis:song.basis,url:song.url});
  }
  const verbs=list(t.verbs);
  for(const w of verbs){if(allVerbs.has(w))throw Error('Overlapping theme verb '+w);allVerbs.add(w);}
  themes.push({...t,verbs,objects:unique(words),adjectives:list(t.adjectives)});
 }
 const locations=list(policy.settings),sentences=[];
 for(const character of source.characters){
  const graph={start:'root',nodes:{root:{accept:false,edges:[]},end:{accept:true,edges:[{words:['beside'],to:'setting'}]},setting:{accept:false,edges:[{words:locations,to:'stop'}]},stop:{accept:true,edges:[]}}};
  let at='root';
  for(const [i,w] of character.tokens.entries()){
   const to='name'+i;graph.nodes[to]={accept:false,edges:[]};graph.nodes[at].edges.push({words:[w],to});at=to;
  }
  const special=policy.special.find(t=>t.id===character.role);
  if(!special)throw Error('Missing character scene policy '+character.role);
  for(const w of list(special.verbs))if(allVerbs.has(w))throw Error('Overlapping special verb');
  for(const [i,t] of [...themes,special].entries()){
   const adj='adj'+i,obj='obj'+i,particle='particle'+i;
   graph.nodes[adj]={accept:false,edges:[{words:list(t.adjectives),to:obj}]};
   graph.nodes[obj]={accept:false,edges:[{words:list(t.objects),to:'end'}]};
   let dest=adj;
   if(t.particle!==undefined){
    if(!WORD.test(t.particle))throw Error('Invalid verb particle');
    graph.nodes[particle]={accept:false,edges:[{words:[t.particle],to:adj}]};dest=particle;
   }
   graph.nodes[at].edges.push({words:list(t.verbs),to:dest});
  }
  compileCountedGrammar(character.id,graph);
  sentences.push({id:character.id,graph});
 }
 const loop=sentences.map(s=>({grammar:s.id,to:ensemble==='free'?0:sentences.length,maxWords:12}));
 const states=ensemble==='free'?[{accept:true,edges:loop}]:[
  ...sentences.map((s,i)=>({accept:false,edges:[{grammar:s.id,to:i+1,maxWords:12}]})),
  {accept:true,edges:loop}
 ];
 return {resources:{sentences,stories:[{id:'story',states}]},provenance:{selectedSongs:selected.length,
  lyricDerivedSongs:selected.filter(s=>s.basis.startsWith('lyrics')).length,
  futureSongs:selected.filter(s=>['forthcoming','site-future-date-passed'].includes(s.status)).length,
  motifEvidence:[...used.values()].sort((a,b)=>(a.theme+':'+a.word).localeCompare(b.theme+':'+b.word))}};
}
export function makeCastGenome(source,policy,options){
 const result=compileCastResources(source,policy,options);
 return {...result,genome:makeBandSeed(result.resources,{checkBytes:4})};
}
export function castValidator(resources,source,{ensemble='free'}={}){
 const parsed=resources.sentences.map(s=>({id:s.id,rows:compileCountedGrammar(s.id,s.graph).rows}));
 const roots=new Map(source.characters.map(c=>[c.tokens[0],c.id])),byId=new Map(parsed.map(s=>[s.id,s]));
 return text=>{
  if(!canonicalSentence(text))return false;
  const ids=[];
  for(const line of text.slice(0,-1).split('. ')){
   const words=line.toLowerCase().split(' '),id=roots.get(words[0]),row=byId.get(id)?.rows.find(r=>r.words===words.length);
   if(!row||row.rankWords(words)===null)return false;
   ids.push(id);
  }
  return ensemble!=='full-cast'||REQUIRED.every((id,i)=>ids[i]===id);
 };
}
export function castDiagnostics(text,source){
 if(!canonicalSentence(text))throw Error('Invalid story');
 const names=new Map(source.characters.map(c=>[c.tokens[0],c]));
 const ids=text.slice(0,-1).split('. ').map(s=>names.get(s.split(' ')[0].toLowerCase())?.id);
 if(ids.some(x=>!x))throw Error('Unknown cast scene');
 return {words:text.split(' ').length,scenes:ids.length,distinctCast:new Set(ids).size,allCast:REQUIRED.every(id=>ids.includes(id)),characters:ids};
}

export function castFrameBounds(resources){
 const sizes=[32,33,256,264],grammar=new Map(resources.sentences.map(s=>[s.id,compileCountedGrammar(s.id,s.graph).rows]));
 const states=resources.stories[0].states,dp=states.map(s=>[s.accept?1n:0n]),bounds=[];
 let total=0n,required=1n<<288n;
 for(let w=1;w<=1024&&bounds.length<sizes.length;w++){
  for(const [i,s] of states.entries()){
   let count=0n;
   for(const e of s.edges)for(const row of grammar.get(e.grammar)){
    if(row.words<=w&&row.words<=e.maxWords)count+=row.capacity*dp[e.to][w-row.words];
   }
   dp[i].push(count);
  }
  total+=dp[0][w];
  while(bounds.length<sizes.length&&total>=required){
   bounds.push({size:sizes[bounds.length],maxWords:w,capacity:total.toString(),required:required.toString()});
   if(bounds.length<sizes.length)required+=1n<<BigInt(8*(sizes[bounds.length]+4));
  }
 }
 if(bounds.length!==sizes.length)throw Error('Cast language lacks full-frame capacity');
 return bounds;
}
