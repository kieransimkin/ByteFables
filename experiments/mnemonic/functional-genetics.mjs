// Typed, scope-aware genetic programming of BFL expressions. Public/synthetic only.
import { compileProgram, SIGNATURES } from './functional-ir.mjs';
const equal=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
const copy=x=>JSON.parse(JSON.stringify(x));
const get=(g,path)=>path.reduce((x,k)=>x[k],g);
function replaceAt(g,path,value){
 const out=copy(g);let parent=out;
 for(const k of path.slice(0,-1))parent=parent[k];
 parent[path.at(-1)]=copy(value);return out;
}
export function analyse(genome){
 const vm=compileProgram(genome.program,{});
 return {sites:vm.sites().map(s=>({...s,path:['program',...s.path]})),signatures:Object.fromEntries(Object.entries(vm.signatures).map(([n,s])=>[n,JSON.parse(s)]))};
}
function dependencies(expr){
 const free=new Set(),calls=new Set();
 function visit(e,bound){
  if(!e||typeof e!=='object')return;
  const extended=(...names)=>new Set([...bound,...names]);
  switch(e.op){
   case 'var':if(!bound.has(e.name))free.add(e.name);break;
   case 'let':visit(e.value,bound);visit(e.body,extended(e.name));break;
   case 'matchOption':visit(e.value,bound);visit(e.none,bound);visit(e.some,extended(e.name));break;
   case 'matchList':visit(e.value,bound);visit(e.empty,bound);visit(e.nonempty,extended(e.head,e.tail));break;
   case 'call':calls.add(e.name);for(const a of e.args)visit(a,bound);break;
   case 'prim':for(const a of e.args)visit(a,bound);break;
   case 'if':visit(e.test,bound);visit(e.then,bound);visit(e.else,bound);break;
   case 'cons':visit(e.head,bound);visit(e.tail,bound);break;
   case 'pair':visit(e.first,bound);visit(e.second,bound);break;
   case 'some':case 'fst':case 'snd':visit(e.value,bound);break;
  }
 }
 visit(expr,new Set());return {free:[...free],calls:[...calls]};
}
export function typedCrossover(a,b,rand){
 const A=analyse(a),B=analyse(b);
 if(!A.sites.length||!B.sites.length)return copy(a);
 const site=A.sites[rand(A.sites.length)],scope=new Map(site.scope);
 const donors=B.sites.filter(d=>{
  if(!equal(d.type,site.type))return false;
  const from=new Map(d.scope),deps=dependencies(get(b,d.path));
  return deps.free.every(n=>scope.has(n)&&equal(scope.get(n),from.get(n)))&&deps.calls.every(n=>Object.hasOwn(A.signatures,n)&&equal(A.signatures[n],B.signatures[n]));
 });
 if(!donors.length)return copy(a);
 return replaceAt(a,site.path,get(b,donors[rand(donors.length)].path));
}
// This is a finite, depth-bounded stochastic expression generator; general
// recursion is introduced by calls to any declared function, including itself.
export function generateExpression(type,scope,signatures,rand,depth=2){
 const choices=[];
 for(const [name,t] of scope)if(equal(type,t))choices.push(()=>({op:'var',name}));
 if(type==='nat')choices.push(()=>({op:'nat',value:String([0,1,2,4,8,32,33,256,264][rand(9)])}));
 else if(type==='bool')choices.push(()=>({op:'bool',value:!!rand(2)}));
 else if(type==='text')choices.push(()=>({op:'text',value:['','story','A word.'][rand(3)]}));
 else if(type==='bytes')choices.push(()=>({op:'bytes',value:['','00','ff'][rand(3)]}));
 else if(type[0]==='option')choices.push(()=>({op:'none',item:type[1]}));
 else if(type[0]==='list')choices.push(()=>({op:'nil',item:type[1]}));
 else if(type[0]==='pair')choices.push(()=>({op:'pair',first:generateExpression(type[1],scope,signatures,rand,0),second:generateExpression(type[2],scope,signatures,rand,0)}));
 if(depth>0){
  const gen=(t,s=scope)=>generateExpression(t,s,signatures,rand,depth-1);
  choices.push(()=>({op:'if',test:gen('bool'),then:gen(type),else:gen(type)}));
  const name=Array.from({length:49},(_,i)=>'local'+i).find(n=>!scope.some(([k])=>k===n));
  if(name)choices.push(()=>({op:'let',name,value:gen('nat'),body:gen(type,[...scope,[name,'nat']])}));
  for(const [name,[args,ret]] of Object.entries(SIGNATURES))if(equal(ret,type))choices.push(()=>({op:'prim',name,args:args.map(t=>gen(t))}));
  for(const [name,[args,ret]] of Object.entries(signatures))if(equal(ret,type))choices.push(()=>({op:'call',name,args:args.map(t=>gen(t))}));
  if(type[0]==='option')choices.push(()=>({op:'some',value:gen(type[1])}));
  if(type[0]==='list')choices.push(()=>({op:'cons',head:gen(type[1]),tail:gen(type)}));
  if(type[0]==='pair')choices.push(()=>({op:'pair',first:gen(type[1]),second:gen(type[2])}));
 }
 if(!choices.length)throw Error('No expression inhabitant');
 return choices[rand(choices.length)]();
}
export function growAST(g,rand){
 const a=analyse(g),site=a.sites[rand(a.sites.length)];
 return replaceAt(g,site.path,generateExpression(site.type,site.scope,a.signatures,rand,1+rand(3)));
}
export function growFunction(g,rand){
 const a=analyse(g),site=a.sites[rand(a.sites.length)];
 const used=new Set(Object.keys(a.signatures));
 const name=Array.from({length:128},(_,i)=>'evolved'+i).find(n=>!used.has(n));
 if(!name||used.size>=128)return copy(g);
 const params=site.scope.slice(0,Math.min(4,site.scope.length)).map(([name,type])=>({name,type}));
 const signatures={...a.signatures,[name]:[params.map(p=>p.type),site.type]};
 const body=generateExpression(site.type,params.map(p=>[p.name,p.type]),signatures,rand,2);
 const out=replaceAt(g,site.path,{op:'call',name,args:params.map(p=>({op:'var',name:p.name}))});
 out.program.functions.push({name,params,returns:site.type,body});return out;
}
export function mutateStructure(g,rand){
 const out=copy(g),sentences=out.resources.sentences,stories=out.resources.stories;
 if(rand(2)&&sentences.length){
  const graph=sentences[rand(sentences.length)].graph;
  const keys=Object.keys(graph.nodes),k=keys[rand(keys.length)],node=graph.nodes[k];
  if(rand(2)&&node.edges.length){
   const e=node.edges[rand(node.edges.length)];
   if(rand(2))e.to=keys[rand(keys.length)];else node.edges.splice(node.edges.indexOf(e),1);
  }else if(k!==graph.start)node.accept=!node.accept;
 }else if(stories.length){
  const states=stories[rand(stories.length)].states,state=states[rand(states.length)];
  if(state.edges.length&&rand(2)){
   const e=state.edges[rand(state.edges.length)];
   if(rand(2))e.to=rand(states.length);else e.maxWords=Math.max(1,Math.min(64,e.maxWords+(rand(2)?1:-1)));
  }else state.accept=!state.accept;
 }
 return out;
}
export function crossoverResources(a,b,rand){
 const out=copy(a),kind=rand(2)?'sentences':'stories',xs=out.resources[kind];
 if(!xs.length)return out;
 const i=rand(xs.length),donor=b.resources[kind].find(r=>r.id===xs[i].id);
 if(donor)xs[i]=copy(donor);return out;
}

// Story automata can change independently of the sentence language. This
// proposal never changes an individual grammar; the compiler/validator must
// still reject unreachable states, ambiguous transitions or lost capacity.
export function mutateStoryStructure(g,rand){
 const out=copy(g),stories=out.resources.stories;
 if(!stories.length)return out;
 const states=stories[rand(stories.length)].states,state=states[rand(states.length)];
 if(state.edges.length&&rand(2)){
  const e=state.edges[rand(state.edges.length)];
  if(rand(2))e.to=rand(states.length);
  else e.maxWords=Math.max(1,Math.min(64,e.maxWords+(rand(2)?1:-1)));
 }else state.accept=!state.accept;
 return out;
}
