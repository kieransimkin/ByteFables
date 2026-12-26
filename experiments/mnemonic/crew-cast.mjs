// Authored Bass Ben & Friends reference grammar; the roster is frozen
// codebook data, not an external runtime lookup or encoded entropy.
import {compileCountedGrammar} from './counted-grammar.mjs';
import {canonicalSentence} from './functional-genome.mjs';
import {makeSeed} from './functional-seeds.mjs';
import {makeFixedSeed} from './functional-founders.mjs';
import {canonicalJSON} from './functional-ir.mjs';
const token=w=>/^[a-z]{1,64}$/.test(w);
const IDs=['carlos','snail','bass-ben','kandi-boom','disco-ginge','rewind','wob-wob','amen-snake','flava-fish','granny-boom'];
const EXTRA=[
 {verbs:['mixed','remixed','looped','recorded','amplified','composed','performed'],objects:['basslines','beats','breakbeats','rhythms','melodies','records','tracks','tunes','chords','harmonies']},
 {verbs:['decorated','illuminated','assembled','unpacked','repaired','connected','adjusted'],objects:['speakers','headphones','turntables','mixers','synthesisers','lasers','strobes','spotlights','stages','projectors','microphones','keyboards','amplifiers','decks']},
 {verbs:['spun','twirled','waved','flashed'],objects:['glowsticks','ribbons','flags','bracelets','scarves','hoops','streamers','discs','mirrors']}
];
const ADJS=['neon','luminous','iridescent','flashing','bouncing','shimmering'];
const LINK=['greeted','hugged','thanked','admired','encouraged','protected','guided','surprised','helped','warned'];
function rosterCheck(r){
 if(r?.schema!=='BFL-crew-roster/0'||!Array.isArray(r.characters)||r.characters.map(c=>c.id).join('|')!==IDs.join('|'))throw Error('Invalid crew roster');
 for(const c of r.characters)if(typeof c.name!=='string'||!c.canonical.split(' ').every(token)||!token(c.alias)||c.name.toLowerCase().replaceAll('-',' ')!==c.canonical)throw Error('Invalid crew name');
 if(new Set(r.characters.map(c=>c.canonical)).size!==10||new Set(r.characters.map(c=>c.alias)).size!==10)throw Error('Duplicate crew identity');
}
function makeGraph(c,next,policy,mandatory){
 const nodes={root:{accept:false,edges:[]},end:{accept:true,edges:[]}};
 function node(id){nodes[id]={accept:false,edges:[]};return id;}
 function edge(from,words,to){nodes[from].edges.push({words:[...words],to});}
 let at='root';
 for(const [i,w] of c.canonical.split(' ').entries()){const n=node('name'+i);edge(at,[w],n);at=n;}
 // Required mutual actions for Carlos and Snail, optional linked actions
 // to the next cast member for the other eight characters.
 const v=mandatory?policy.interactionVerbs:LINK,action=node('link'),adverb=node('link-adverb');
 edge(at,v,action);edge(action,[next.alias],adverb);
 nodes[adverb].accept=true;edge(adverb,policy.interactionAdverbs,'end');
 if(!mandatory)for(const [i,g] of [...policy.groups,...EXTRA].entries()){
  const a=node('action'+i),z=node('target'+i);
  edge(at,g.verbs,a);edge(a,g.objects,'end');const mods=[...new Set([...policy.modifiers,...ADJS])].filter(w=>!g.objects.includes(w));if(mods.length){edge(a,mods,z);edge(z,g.objects,'end');}else delete nodes[z];
 }
 const graph={start:'root',nodes};compileCountedGrammar(c.id,graph);return graph;
}
export function crewResources(roster,policy){
 rosterCheck(roster);
 const cs=roster.characters;
 const sentences=cs.map((c,i)=>({id:c.id,graph:makeGraph(c,cs[i===0?1:i===1?0:(i+1)%cs.length],policy,i<2)}));
 const states=sentences.map((s,i)=>({accept:i===0,edges:[{grammar:s.id,to:(i+1)%sentences.length,maxWords:8}]}));
 return {sentences,stories:[{id:'story',states}]};
}
export function makeCrewSeed(roster,policy,options={}){
 const source={...makeSeed(),resources:crewResources(roster,policy)};
 return makeFixedSeed({source,checkBytes:4,spread:true,placement:options.placement??'suffix',multiplier:options.multiplier??1});
}
export function crewValidator(roster,policy){
 const r=crewResources(roster,policy),gs=r.sentences.map(s=>compileCountedGrammar(s.id,s.graph));
 return text=>{
  if(!canonicalSentence(text))return false;
  const clauses=text.slice(0,-1).toLowerCase().split('. ');
  if(!clauses.length||clauses.length%gs.length)return false;
  return clauses.every((c,i)=>{
   const ts=c.split(' '),row=gs[i%gs.length].rows.find(r=>r.words===ts.length);
   return !!row&&row.rankWords(ts)!==null;
  });
 };
}
export function crewDisplay(roster,text){
 rosterCheck(roster);if(!canonicalSentence(text))throw Error('Invalid canonical crew story');
 return text.split('. ').map(s=>{
  const c=roster.characters.find(c=>s.toLowerCase().startsWith(c.canonical+' '));
  return c?c.name+s.slice(c.canonical.length):s;
 }).join('. ');
}
export function crewRestore(roster,text){
 rosterCheck(roster);if(typeof text!=='string'||text.length>65536)return null;
 const s=text.split('. ').map(x=>{
  const c=roster.characters.find(c=>x.startsWith(c.name+' '));
  return c?c.canonical[0].toUpperCase()+c.canonical.slice(1)+x.slice(c.name.length):x;
 }).join('. ');
 return canonicalSentence(s)&&crewDisplay(roster,s)===text?s:null;
}
export function crewDiagnostics(roster,policy,text){
 if(!crewValidator(roster,policy)(text))throw Error('Story outside crew reference');
 const clauses=text.slice(0,-1).split('. '),cycles=clauses.length/10;
 return {scenes:clauses.length,cycles,distinctActors:10,scenesPerCharacter:cycles,mandatoryMutualActions:cycles*2,duplicateClauseFraction:1-new Set(clauses).size/clauses.length};
}
export function exactCrewReference(genome,roster,policy){return canonicalJSON(genome.resources)===canonicalJSON(crewResources(roster,policy));}
