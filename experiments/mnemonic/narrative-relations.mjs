// Controlled relational consistency diagnostic for GlimmerFable, not a general NLP parser.
import assert from 'node:assert/strict';
export const TYPES=Object.freeze(['assigned','before','causes']);
export const LABELS=Object.freeze(['entailed','contradicted','unknown']);
const atom=/^[a-z][a-z-]{0,39}$/;
const key=(a,b)=>JSON.stringify([a,b]);
export function relation(type,subject,object,positive=true){
 assert.ok(TYPES.includes(type)&&typeof subject==='string'&&typeof object==='string'&&atom.test(subject)&&atom.test(object));
 assert.equal(typeof positive,'boolean');
 return {type,subject,object,positive};
}
function checked(r){
 assert.deepEqual(Object.keys(r).sort(),['object','positive','subject','type']);
 return relation(r.type,r.subject,r.object,r.positive);
}
// assigned(actor,item) is exclusive only in the explicitly stipulated static assignment world.
// before is strict and transitive; causes is directed, neither asymmetric nor transitive by default.
export function knowledge(facts){
 assert.ok(Array.isArray(facts)&&facts.length<=64);
 const assignments=new Map(),edges=new Map(),positive=new Set(),negative=new Set(),nodes=new Set();
 const k=r=>JSON.stringify([r.type,r.subject,r.object]);
 for(const raw of facts){
  const r=checked(raw),id=k(r);
  (r.positive?positive:negative).add(id);
  if(r.type==='assigned'&&r.positive){
   assert.ok(!assignments.has(r.object)||assignments.get(r.object)===r.subject,'Conflicting exclusive assignments');
   assignments.set(r.object,r.subject);
  }
  if(r.type==='before'){
   nodes.add(r.subject);nodes.add(r.object);
   if(r.positive){if(!edges.has(r.subject))edges.set(r.subject,new Set());edges.get(r.subject).add(r.object);}
  }
 }
 for(const id of positive)assert.ok(!negative.has(id),'Explicit contradiction');
 // Closure over strict temporal precedence. Cycles invalidate the context, not the claim.
 const closure=new Set();
 for(const a of nodes){
  const visited=new Set(),todo=[...(edges.get(a)??[])];
  while(todo.length){const b=todo.pop();if(visited.has(b))continue;visited.add(b);todo.push(...(edges.get(b)??[]));}
  assert.ok(!visited.has(a),'Temporal cycle');
  for(const b of visited){closure.add(key(a,b));assert.ok(!negative.has(k(relation('before',a,b))),'Negative temporal contradiction');}
 }
 for(const id of negative){
  const [t,a,b]=JSON.parse(id);
  if(t==='assigned')assert.notEqual(assignments.get(b),a,'Negative assignment contradiction');
 }
 function classify(raw){
  const r=checked(raw),id=k(r);let yes=positive.has(id),no=negative.has(id);
  if(r.type==='assigned'&&assignments.has(r.object)){yes||=assignments.get(r.object)===r.subject;no||=assignments.get(r.object)!==r.subject;}
  if(r.type==='before'){
   yes||=closure.has(key(r.subject,r.object));
   no||=r.subject===r.object||closure.has(key(r.object,r.subject));
  }
  assert.ok(!(yes&&no),'Inconsistent inference');
  if(!r.positive)[yes,no]=[no,yes];
  return yes?'entailed':no?'contradicted':'unknown';
 }
 return {classify};
}
// Text adapter accepts whole sentences only; unmatched language is an explicit abstention.
// No substring guessing, no scenario identifiers, no expected labels.
const patterns=[
 [/^([a-z][a-z-]*) was (not )?assigned to ([a-z][a-z-]*)\.$/,(m)=>relation('assigned',m[3],m[1],!m[2])],
 [/^([a-z][a-z-]*) had (no )?assignment for ([a-z][a-z-]*)\.$/,(m)=>relation('assigned',m[1],m[3],!m[2])],
 [/^([a-z][a-z-]*) happened (not )?before ([a-z][a-z-]*)\.$/,(m)=>relation('before',m[1],m[3],!m[2])],
 [/^([a-z][a-z-]*) happened (not )?after ([a-z][a-z-]*)\.$/,(m)=>relation('before',m[3],m[1],!m[2])],
 [/^([a-z][a-z-]*) (did not cause|caused) ([a-z][a-z-]*)\.$/,(m)=>relation('causes',m[1],m[3],m[2]==='caused')],
 [/^([a-z][a-z-]*) was (not )?caused by ([a-z][a-z-]*)\.$/,(m)=>relation('causes',m[3],m[1],!m[2])]
];
export function extract(text){
 if(typeof text!=='string'||text.length>256)return null;
 for(const [re,parse] of patterns){const m=text.trim().toLowerCase().match(re);if(m)return parse(m);}
 return null;
}
export function assess(context,claim){
 assert.ok(Array.isArray(context)&&context.length<=64);
 const facts=context.map(extract),query=extract(claim);
 if(facts.includes(null)||query===null)return {status:'unsupported',label:null,facts,query};
 try{return {status:'evaluated',label:knowledge(facts).classify(query),facts,query};}
 catch(e){if(e instanceof assert.AssertionError)return {status:'invalid-context',label:null,facts,query};throw e;}
}
