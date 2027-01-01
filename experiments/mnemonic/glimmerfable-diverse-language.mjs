// Require at least two different continuation families without prescribing
// an order, template or additional encoded selector. Preserve the base states.
import assert from 'node:assert/strict';
import {compileCountedGrammar} from './counted-grammar.mjs';
import {structuralFamily,FAMILIES} from './glimmerfable-structural-capacity.mjs';
export function diverseLanguage(resource,{maxStates=160}={}){
 assert.ok(Number.isInteger(maxStates)&&maxStates>=1&&maxStates<=160);
 assert.equal(resource.stories.length,1);
 const story=resource.stories[0],states=story.states;
 assert.ok(states.length>0&&states.length<=160);
 assert.ok(!states[0].accept&&states.every(s=>s.edges.every(e=>Number.isInteger(e.to)&&e.to>0&&e.to<states.length)),'Opening state must not be revisited');
 // A story-edge monitor cannot distinguish different families within
 // one grammar edge. Refuse rather than mislabel a recovered pair.
 const actor=resource.sentences.find(s=>s.id==='branching-described-actor-events');
 if(actor&&compileCountedGrammar(actor.id,actor.graph).rows.some(r=>r.words===2))return {resource:null,reason:'width-dependent-family-monitor'};
 const SAT=FAMILIES.length+1,product=[],keys=new Map(),todo=[];
 const add=(base,seen)=>{
  const key=base+':'+seen;
  if(keys.has(key))return keys.get(key);
  const i=product.length;keys.set(key,i);product.push({base,seen,accept:states[base].accept&&seen===SAT,edges:[]});todo.push(i);return i;
 };
 add(0,0);
 for(let q=0;q<todo.length;q++){
  const n=product[todo[q]];
  for(const e of states[n.base].edges){
   const family=structuralFamily(e.grammar,n.base),f=family===null?0:FAMILIES.indexOf(family)+1;
   let seen=n.seen;
   if(f&&seen!==SAT)seen=seen===0?f:seen===f?seen:SAT;
   n.edges.push({...e,to:add(e.to,seen)});
  }
 }
 const live=new Set(product.flatMap((n,i)=>n.accept?[i]:[]));
 let changed=true;
 while(changed){changed=false;for(const [i,n] of product.entries())if(!live.has(i)&&n.edges.some(e=>live.has(e.to))){live.add(i);changed=true;}}
 if(!live.has(0))return {resource:null,reason:'no-mixed-family-language',reachableStates:product.length};
 if(live.size>maxStates)return {resource:null,reason:'diversity-state-budget',reachableStates:product.length,liveStates:live.size};
 const indices=[...live].sort((a,b)=>a-b),map=new Map(indices.map((i,j)=>[i,j]));
 const next=indices.map(i=>({accept:product[i].accept,edges:product[i].edges.filter(e=>live.has(e.to)).map(e=>({...e,to:map.get(e.to)}))}));
 const used=new Set(next.flatMap(s=>s.edges.map(e=>e.grammar)));
 return {resource:{sentences:resource.sentences.filter(s=>used.has(s.id)),stories:[{...story,states:next}]},reason:null,reachableStates:product.length,liveStates:next.length};
}
export function auditDiversePath(path){
 const families=new Set(path.slice(1).map(id=>structuralFamily(id,1)));
 assert.ok(families.size>=2,'Fewer than two continuation families');
 return families.size;
}
// Restriction is useful only if every supported payload size keeps its
// original exact word schedule. This does not imply full qualification.
export function schedulePreserved(total,sizes,schedule,checkBits=16){
 assert.equal(sizes.length,schedule.length);
 return sizes.every((size,i)=>(total[schedule[i]]??0n)>=(1n<<BigInt(size*8+checkBits)));
}
