import test from 'node:test';
import assert from 'node:assert/strict';
import {PACK,GOALS,PROGRESS,SETBACKS,COMPACT,MODES,sceneResources,schedule,fixture,expandContext,storyCoverage} from '../experiments/mnemonic/glimmerfable-contextual-pronouns.mjs';
import {sceneResources as parent,fixture as oldFixture} from '../experiments/mnemonic/glimmerfable-persistent-context.mjs';
import {traceFor,counts} from '../experiments/mnemonic/glimmerfable-bass-ben-stories.mjs';
import {compileCountedGrammar} from '../experiments/mnemonic/counted-grammar.mjs';
const cap=s=>s[0].toUpperCase()+s.slice(1)+'.';
function parts(s){
 const g=GOALS.scenes.find(x=>x.id===s.id),f=PROGRESS.scenes.find(x=>x.id===s.id),p=SETBACKS.scenes.find(x=>x.id===s.id).pairs[0],short=COMPACT.scenes.find(x=>x.id===s.id);
 return [cap(g.opening.join(' ')),cap(['then',PACK.aliases[s.characters[0]],p[2],short.adjectives[0].adjective,p[3],'and',...f.actions[0]].join(' ')),cap(short.closing.join(' '))];
}
test('exact two-arm schedules with identical named and narrative languages',()=>{
 const p=parent(),a=sceneResources('pronoun-only'),b=sceneResources('mixed');
 assert.equal(a.sentences.length,88);assert.equal(a.stories[0].states.length,82);
 assert.deepEqual(a.stories,b.stories);
 for(const [i,s] of p.sentences.entries()){
  if(!/-implicit-[0-3]$/.test(s.id)){
   assert.deepEqual(a.sentences[i],s);assert.deepEqual(b.sentences[i],s);continue;
  }
  const count=g=>new Map(compileCountedGrammar(g.id,g.graph).rows.map(r=>[r.words,r.capacity]));
  const x=count(s),y=count(a.sentences[i]),z=count(b.sentences[i]);
  for(let w=2;w<=7;w++){
   assert.equal(y.get(w)??0n,x.get(w-1)??0n);
   assert.equal(z.get(w)??0n,(x.get(w)??0n)+(x.get(w-1)??0n));
  }
 }
 const x=counts(p,35),y=counts(a,35),z=counts(b,35);
 assert.ok(z.every((n,i)=>n>=x[i]&&n>=y[i]));
 assert.deepEqual(schedule('pronoun-only'),[91,93,579,596]);
 assert.deepEqual(schedule('mixed'),[80,82,492,507]);
 assert.throws(()=>sceneResources('unknown'));
});
test('pronouns bind and switch in every scene; fragments accepted only in mixed arm',()=>{
 const a=traceFor(sceneResources('pronoun-only')),b=traceFor(sceneResources('mixed')),old=traceFor(parent());
 for(const s of PACK.scenes){
  const [entry,step,end]=parts(s),suffix=[s.verbs[0],s.objects[0]].join(' ');
  for(const [i,id] of s.characters.entries()){
   const actor=PACK.aliases[id],other=PACK.aliases[s.characters[(i+1)%4]];
   const named=cap(actor+' '+suffix),switched=cap(other+' '+suffix),pronoun=cap('they '+suffix),fragment=cap(suffix);
   const story=[entry,named,pronoun,switched,pronoun,step,named,pronoun,end].join(' ');
   const explicit=[entry,named,named,switched,switched,step,named,named,end].join(' ');
   assert.ok(a(story));assert.ok(b(story));assert.ok(old(explicit));assert.equal(old(story),null);
   assert.deepEqual(expandContext(story,a),{text:explicit,implicitClauses:3,pronounClauses:3,fragmentClauses:0});
   const mixed=[entry,named,pronoun,switched,fragment,step,named,pronoun,end].join(' ');
   assert.equal(a(mixed),null);assert.ok(b(mixed));
   assert.deepEqual(expandContext(mixed,b),{text:explicit,implicitClauses:3,pronounClauses:2,fragmentClauses:1});
   const row=storyCoverage(mixed,b);assert.equal(row.fragmentClauses,1);assert.equal(row.pronounClauses,2);assert.ok(row.characterIds.includes(id));
   for(const trace of [a,b]){
    assert.equal(trace([entry,pronoun,step,end].join(' ')),null);
    assert.equal(trace([entry,named,step,pronoun,end].join(' ')),null);
    assert.equal(trace([entry,named,pronoun,end].join(' ')),null);
    assert.ok(trace(explicit));
   }
  }
 }
});
test('matched public fixtures',()=>{
 assert.deepEqual(MODES,['pronoun-only','mixed']);
 for(const n of [32,33])for(let i=0;i<64;i++)assert.equal(fixture(n,i),oldFixture(n,i));
});
