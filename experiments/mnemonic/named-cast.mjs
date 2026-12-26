// An explicitly authored fictional reference language. Names are fixed
// world-building, not a claim of corpus-derived valency or encoded entropy.
import {compileCountedGrammar} from './counted-grammar.mjs';
import {compileGenome,canonicalSentence} from './functional-genome.mjs';
import {makeSeed} from './functional-seeds.mjs';
import {makeFixedSeed} from './functional-founders.mjs';
import {canonicalJSON} from './functional-ir.mjs';
const word=w=>typeof w==='string'&&/^[a-z]{1,64}$/.test(w);
function words(xs){
 if(!Array.isArray(xs)||!xs.length||xs.length>6000||xs.some(w=>!word(w))||new Set(xs).size!==xs.length)throw Error('Invalid named cast vocabulary');
 return [...xs];
}
function validatePolicy(p){
 if(p?.schema!=='BFL-named-cast-policy/0'||!Array.isArray(p.characters)||p.characters.length!==2||p.characters[0].id!=='carlos'||p.characters[1].id!=='snail'||!Array.isArray(p.groups)||!p.groups.length||p.groups.length>16)throw Error('Invalid named cast policy');
 if(p.characters[0].name.join(' ')!=='carlos the bat'||p.characters[1].name.join(' ')!=='go faster snail'||p.characters[0].alias.join(' ')!=='carlos'||p.characters[1].alias.join(' ')!=='snail')throw Error('Named cast identity changed');
 for(const x of p.characters){words(x.name);words(x.alias);}
 const seen=new Set();
 for(const g of p.groups){words(g.objects);for(const v of words(g.verbs)){if(seen.has(v))throw Error('Overlapping action verbs');seen.add(v);}}
 words(p.modifiers);words(p.interactionVerbs);words(p.interactionAdverbs);
}
function graph(prefix,p,interaction=null,compound=false,sharedObjects=false,flexible=false,connectives=false,tripleActions=false){
 const nodes={root:{accept:false,edges:[]},end:{accept:true,edges:[]}};
 function node(id){nodes[id]={accept:false,edges:[]};return id;}
 function edge(from,ws,to){nodes[from].edges.push({words:[...ws],to});}
 let at='root';
 for(const [i,w] of prefix.entries()){const next=node('name'+i);edge(at,[w],next);at=next;}
 if(interaction){
  const action=node('interaction'),target=node('interaction-target');
  edge(at,p.interactionVerbs,action);
  edge(action,[interaction],target);nodes[target].accept=true;
  edge(target,p.interactionAdverbs,'end');
 }else {
  const firstEnd=compound?node('first-action-end'):'end';
  if(compound&&flexible)nodes[firstEnd].accept=true;
  function actions(start,finish,label,modifiers){
   for(const [i,g] of p.groups.entries()){
    const a=node(label+'action'+i);
    edge(start,g.verbs,a);
    if(sharedObjects){
     const first=node(label+'first-object'+i),second=node(label+'second-object'+i);
     edge(a,g.objects,first);if(flexible)nodes[first].accept=true;edge(first,['and'],second);edge(second,g.objects,finish);
    }else edge(a,g.objects,finish);
    if(modifiers){const z=node(label+'target'+i);edge(a,p.modifiers,z);edge(z,g.objects,sharedObjects?label+'first-object'+i:finish);}
   }
  }
  actions(at,firstEnd,'',true);
  if(compound){
   const next=node('second-action-start');
   edge(firstEnd,connectives?['and','then']:['and'],next);
   const secondEnd=tripleActions?node('second-action-end'):'end';
   actions(next,secondEnd,'second-',true);
   if(tripleActions){
    nodes[secondEnd].accept=true;
    const third=node('third-action-start');
    edge(secondEnd,connectives?['and','then']:['and'],third);
    actions(third,'end','third-',true);
   }
  }
 }
 const result={start:'root',nodes};compileCountedGrammar('named-cast',result);return result;
}
export function namedResources(policy,{aliases=true,compound=false,reciprocalOpening=false,sharedObjects=false,flexible=false,adaptiveOrder=false,balancedQuartets=false,boundedImbalance=false,connectives=false,tripleActions=false}={}){
 validatePolicy(policy);if(typeof aliases!=='boolean'||typeof compound!=='boolean'||typeof reciprocalOpening!=='boolean'||typeof sharedObjects!=='boolean'||(sharedObjects&&compound)||typeof flexible!=='boolean'||(flexible&&!compound&&!sharedObjects)||typeof adaptiveOrder!=='boolean'||(adaptiveOrder&&!reciprocalOpening)||typeof balancedQuartets!=='boolean'||(balancedQuartets&&!adaptiveOrder)||typeof boundedImbalance!=='boolean'||(boundedImbalance&&(!adaptiveOrder||balancedQuartets))||typeof connectives!=='boolean'||(connectives&&!compound)||typeof tripleActions!=='boolean'||(tripleActions&&(!compound||!flexible)))throw Error('Invalid aliases option');
 const [c,s]=policy.characters,cn=aliases?c.alias:c.name,sn=aliases?s.alias:s.name;
 const sentences=[
  {id:'carlos-intro',graph:graph(c.name,policy)},{id:'snail-intro',graph:graph(s.name,policy)},
  {id:'carlos-interaction',graph:graph(cn,policy,'snail')},{id:'snail-interaction',graph:graph(sn,policy,'carlos')},
  {id:'carlos-scene',graph:graph(cn,policy,null,compound,sharedObjects,flexible,connectives,tripleActions)},{id:'snail-scene',graph:graph(sn,policy,null,compound,sharedObjects,flexible,connectives,tripleActions)}
 ];
 // First both named introductions, then one direct interaction each,
 // followed by alternating character-led action scenes. Only complete
 // pairs are accepted. No hidden metadata or optional free text.
 if(reciprocalOpening){
  // Both full names are introduced as subjects of the two reciprocal
  // actions. The target aliases are already defined by the fixed cast.
  const compact=[
   {id:'carlos-intro-interaction',graph:graph(c.name,policy,'snail')},
   {id:'snail-intro-interaction',graph:graph(s.name,policy,'carlos')},
   ...sentences.slice(4)
  ];
  const states=compact.map((s,i)=>({accept:i===2,edges:[{grammar:s.id,to:i===3?2:i+1,maxWords:(compound||sharedObjects)&&i>=2?(tripleActions?(aliases?12:14):(aliases?8:10)):6}]}));
  if(boundedImbalance){
   // A walk on the difference in actor counts. Every prefix stays within
   // two clauses of balance; only zero difference may terminate.
   const maxWords=(compound||sharedObjects)?(tripleActions?(aliases?12:14):(aliases?8:10)):6;
   states.length=2;
   const differences=[0,1,-1,2,-2];
   for(const d of differences){
    const edges=[];
    if(d<2)edges.push({grammar:'carlos-scene',to:2+differences.indexOf(d+1),maxWords});
    if(d>-2)edges.push({grammar:'snail-scene',to:2+differences.indexOf(d-1),maxWords});
    states.push({accept:d===0,edges});
   }
  }else if(balancedQuartets){
   // Count each actor exactly twice per block. Every accepted block has
   // six possible subject orders instead of four for two independent pairs.
   const maxWords=(compound||sharedObjects)?(tripleActions?(aliases?12:14):(aliases?8:10)):6;
   states.length=2;
   const index=new Map();
   for(let a=0;a<=2;a++)for(let b=0;b<=2;b++){
    if(a===2&&b===2)continue;
    index.set(a+','+b,states.length);
    states.push({accept:a===0&&b===0,edges:[]});
   }
   const next=(a,b)=>a===2&&b===2?2:index.get(a+','+b);
   for(let a=0;a<=2;a++)for(let b=0;b<=2;b++){
    if(a===2&&b===2)continue;
    const edges=states[index.get(a+','+b)].edges;
    if(a<2)edges.push({grammar:'carlos-scene',to:next(a+1,b),maxWords});
    if(b<2)edges.push({grammar:'snail-scene',to:next(a,b+1),maxWords});
   }
  }else if(adaptiveOrder){
   // Each complete pair contains both actors, but their order is data.
   // Different first tokens make the two outgoing grammars disjoint.
   const maxWords=(compound||sharedObjects)?(tripleActions?(aliases?12:14):(aliases?8:10)):6;
   states[2]={accept:true,edges:[{grammar:'carlos-scene',to:3,maxWords},{grammar:'snail-scene',to:4,maxWords}]};
   states[3]={accept:false,edges:[{grammar:'snail-scene',to:2,maxWords}]};
   states.push({accept:false,edges:[{grammar:'carlos-scene',to:2,maxWords}]});
  }
  return {sentences:compact,stories:[{id:'story',states}]};
 }
 const states=sentences.map((s,i)=>({accept:i===4,edges:[{grammar:s.id,to:i===5?4:i+1,maxWords:(compound||sharedObjects)&&i>=4?(tripleActions?(aliases?12:14):(aliases?8:10)):6}]}));
 return {sentences,stories:[{id:'story',states}]};
}
export function makeNamedCastSeed(policy,{aliases=true,compound=false,reciprocalOpening=false,sharedObjects=false,flexible=false,adaptiveOrder=false,balancedQuartets=false,boundedImbalance=false,connectives=false,tripleActions=false,placement='suffix',multiplier=1}={}){
 const source={...makeSeed(),resources:namedResources(policy,{aliases,compound,reciprocalOpening,sharedObjects,flexible,adaptiveOrder,balancedQuartets,boundedImbalance,connectives,tripleActions})};
 return makeFixedSeed({source,checkBytes:4,placement,multiplier,spread:true});
}
export function namedCastValidator(policy,options={}){
 const resources=namedResources(policy,options),machine=resources.stories[0].states;
 const grammars=new Map(resources.sentences.map(s=>[s.id,compileCountedGrammar(s.id,s.graph)]));
 return text=>{
  if(!canonicalSentence(text))return false;
  const clauses=text.slice(0,-1).toLowerCase().split('. ');
  let state=0;
  for(const clause of clauses){
   const tokens=clause.split(' ');
   const matches=machine[state].edges.filter(e=>{
    if(tokens.length>e.maxWords)return false;
    const r=grammars.get(e.grammar).rows.find(r=>r.words===tokens.length);
    return r&&r.rankWords(tokens)!==null;
   });
   if(matches.length!==1)return false;
   state=matches[0].to;
  }
  return machine[state].accept;
 };
}
// Separate presentation spelling, reversible and limited to full-name
// clause prefixes. Canonical text still obeys the original ASCII grammar.
export function displayNamedCast(text){
 if(!canonicalSentence(text))throw Error('Invalid canonical named story');
 return text.split('. ').map(s=>s.startsWith('Go faster snail ')?s.replace('Go faster snail ','Go-faster Snail '):s).join('. ');
}
export function restoreNamedCast(text){
 if(typeof text!=='string'||text.length>65536)return null;
 const restored=text.split('. ').map(s=>s.startsWith('Go-faster Snail ')?s.replace('Go-faster Snail ','Go faster snail '):s).join('. ');
 return canonicalSentence(restored)&&displayNamedCast(restored)===text?restored:null;
}
export function namedCastDiagnostics(text,policy,options={}){
 if(!namedCastValidator(policy,options)(text))throw Error('Story outside authored cast language');
 const clauses=text.slice(0,-1).split('. '),n=clauses.length;
 return {scenes:n,carlosScenes:n/2,snailScenes:n/2,mandatoryCrossCharacterActions:2,distinctActors:2,duplicateClauseFraction:1-new Set(clauses).size/n};
}
export function exactNamedReference(genome,policy,options={}){
 return canonicalJSON(genome.resources)===canonicalJSON(namedResources(policy,options));
}
