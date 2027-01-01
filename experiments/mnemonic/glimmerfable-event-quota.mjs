// Reserve an actual event clause in every complete five-pair continuation.
import assert from 'node:assert/strict';
import {compileCountedGrammar} from './counted-grammar.mjs';
import {counts} from './glimmerfable-bass-ben-stories.mjs';
import {openingMass} from './glimmerfable-transitive-opening-density.mjs';
import {resourceSize} from './glimmerfable-syllable-budget.mjs';
import {XL_RESOURCE_LIMITS} from './functional-genome.mjs';

// Difference of exact projected root languages. No enumeration of pairs;
// memoize each distinct pair of complete suffix signatures.
export function exclusiveEvents(events,blocked,full){
 const cache=new Map(),decoded=new Map(),ids=new Map(),rows=new Map();let mass=0n;
 const key=s=>{if(!ids.has(s))ids.set(s,ids.size);return ids.get(s);};
 const parse=s=>{if(!decoded.has(s))decoded.set(s,JSON.parse(s));return decoded.get(s);};
 for(const [w,{full:s}] of events.languages){
  const ban=blocked.languages.get(w)?.full??'[]',all=full.languages.get(w)?.full;
  assert.ok(all,'Event root missing from full projection');
  const k=JSON.stringify([key(s),key(ban),key(all)]);
  if(!cache.has(k)){
   const permitted=new Set(parse(all)),denied=new Set(parse(ban)),source=parse(s);
   assert.ok(source.every(x=>permitted.has(x)),'Event outside full language');
   cache.set(k,JSON.stringify(source.filter(x=>!denied.has(x))));
  }
  const sig=cache.get(k),n=parse(sig).length;
  if(n){rows.set(w,sig);mass+=BigInt(n);}
 }
 return {rows,mass,partitions:cache.size};
}

export function eventCounts(opening,mass,E,max=512,command=null){
 const [A,F,H,M]=mass.map(BigInt),B=H*F+M*A;
 assert.ok(E>0n&&E<=F&&A>0n&&B>0n);
 const C=command??F;
 assert.ok(C>0n&&C<=F);
 const prefix=[1n,A,A*E,A*E*H,A*E*B],cycle=A*E*B*C;
 return Array.from({length:max+1},(_,w)=>{
  const length=w%2?3:2;
  if(w<length)return 0n;
  const n=(w-length)/2;
  return opening[w%2]*cycle**BigInt(Math.floor(n/5))*prefix[n%5];
 });
}

export function reserveEventSlot(built,exclusive,{rootLimit=256}={}){
 assert.ok(Number.isInteger(rootLimit)&&rootLimit>=1&&rootLimit<=256);
 const E=exclusive.mass;
 if(!E)return {resource:null,reason:'no-exclusive-events',eventPairs:'0'};
 const parent=built.resource,story=parent.stories[0],slot=story.states[2];
 // State 2 is the first unrestricted slot after the mandatory global
 // anchor, not either branch of the adaptive two-pair gate.
 assert.ok(slot.accept&&slot.edges.length&&slot.edges.every(e=>built.membership.unrestricted.includes(e.grammar)&&e.to===3&&e.maxWords===2));
 const buckets=new Map();
 for(const [w,s] of exclusive.rows){
  if(!buckets.has(s))buckets.set(s,[]);
  buckets.get(s).push(w);
 }
 const entries=[...buckets].sort((a,b)=>a[0]<b[0]?-1:a[0]>b[0]?1:0),sentences=[],edges=[];
 let compiled=0n;
 for(let offset=0;offset<entries.length;offset+=rootLimit){
  const id='quota-event-'+Math.floor(offset/rootLimit),nodes={r:{accept:false,edges:[]},e:{accept:true,edges:[]}};
  for(const [sig,roots] of entries.slice(offset,offset+rootLimit)){
   const heads=JSON.parse(sig),to='s'+nodes.r.edges.length;
   if(roots.length>65536||heads.length>65536)return {resource:null,reason:'event-edge-budget',eventPairs:String(E)};
   nodes.r.edges.push({words:[...roots].sort(),to});nodes[to]={accept:false,edges:[{words:heads,to:'e'}]};
  }
  const graph={start:'r',nodes},rows=compileCountedGrammar(id,graph).rows;
  assert.equal(rows.length,1);assert.equal(rows[0].words,2);compiled+=rows[0].capacity;
  sentences.push({id,graph});edges.push({grammar:id,to:3,maxWords:2});
 }
 assert.equal(compiled,E);
 const resource={sentences:[...parent.sentences,...sentences],stories:[{...story,states:story.states.map((s,i)=>i===2?{...s,edges}:s)}]};
 const size=resourceSize(resource),receipt={eventPairs:String(E),eventShards:sentences.length,eventPartitions:exclusive.partitions,size};
 if(resource.sentences.length>160||edges.length>16||size.tokenOccurrences>XL_RESOURCE_LIMITS.tokenOccurrences||size.jsonChars>XL_RESOURCE_LIMITS.jsonChars)return {resource:null,reason:'event-resource-budget',...receipt};
 const total=eventCounts(openingMass(resource),built.mass,E);
 assert.deepEqual(counts(resource,512),total);
 assert.ok(total.every((n,w)=>n<=built.total[w]));
 return {resource,total,reason:null,...receipt};
}

export function verifyEventTrace(path){
 // One opening, then one event at pair #2, #7, #12, etc.
 const tails=path.slice(1);
 for(let i=1;i<tails.length;i+=5)assert.ok(tails[i].startsWith('quota-event-'),'Missing required event clause');
 return Math.floor((tails.length+3)/5);
}

 // The last unrestricted transition of the four-of-ten cycle returns
 // to state one. Find it by its edges, not by the numeric state index:
 // the deferred-debt state can be absent.
export function reserveCommandSlot(built,exclusive,{rootLimit=256}={}){
 assert.ok(Number.isInteger(rootLimit)&&rootLimit>=1&&rootLimit<=256);
 const C=exclusive.mass;
 if(!C)return {resource:null,reason:'no-exclusive-commands',commandPairs:'0'};
 const parent=built.resource,story=parent.stories[0];
 const candidates=story.states.map((s,i)=>({s,i})).filter(({s,i})=>i>0&&s.accept&&s.edges.length&&s.edges.every(e=>built.membership.unrestricted.includes(e.grammar)&&e.to===1&&e.maxWords===2));
 assert.equal(candidates.length,1,'Expected unique last unrestricted slot');
 const index=candidates[0].i,grouped=new Map();
 for(const [w,s] of exclusive.rows){
  if(!grouped.has(s))grouped.set(s,[]);
  grouped.get(s).push(w);
 }
 const entries=[...grouped].sort((a,b)=>a[0]<b[0]?-1:a[0]>b[0]?1:0),sentences=[],edges=[];
 let compiled=0n;
 for(let offset=0;offset<entries.length;offset+=rootLimit){
  const id='quota-command-'+Math.floor(offset/rootLimit),nodes={r:{accept:false,edges:[]},e:{accept:true,edges:[]}};
  for(const [sig,roots] of entries.slice(offset,offset+rootLimit)){
   const heads=JSON.parse(sig),to='s'+nodes.r.edges.length;
   if(roots.length>65536||heads.length>65536)return {resource:null,reason:'command-edge-budget',commandPairs:String(C)};
   nodes.r.edges.push({words:[...roots].sort(),to});nodes[to]={accept:false,edges:[{words:heads,to:'e'}]};
  }
  const graph={start:'r',nodes},rows=compileCountedGrammar(id,graph).rows;
  assert.equal(rows.length,1);assert.equal(rows[0].words,2);compiled+=rows[0].capacity;
  sentences.push({id,graph});edges.push({grammar:id,to:1,maxWords:2});
 }
 assert.equal(compiled,C);
 const resource={sentences:[...parent.sentences,...sentences],stories:[{...story,states:story.states.map((s,i)=>i===index?{...s,edges}:s)}]};
 const size=resourceSize(resource),receipt={commandPairs:String(C),commandShards:sentences.length,commandPartitions:exclusive.partitions,size};
 if(resource.sentences.length>160||edges.length>16||size.tokenOccurrences>XL_RESOURCE_LIMITS.tokenOccurrences||size.jsonChars>XL_RESOURCE_LIMITS.jsonChars)return {resource:null,reason:'command-resource-budget',...receipt};
 const total=eventCounts(openingMass(resource),built.mass,BigInt(built.eventPairs),512,C);
 assert.deepEqual(counts(resource,512),total);
 assert.ok(total.every((n,w)=>n<=built.total[w]));
 return {resource,total,reason:null,...receipt};
}
export function verifyCommandTrace(path){
 const tails=path.slice(1);
 for(let i=4;i<tails.length;i+=5)assert.ok(tails[i].startsWith('quota-command-'),'Missing required command clause');
 return Math.floor(tails.length/5);
}
