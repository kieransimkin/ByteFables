import test from 'node:test';
import assert from 'node:assert/strict';
import {PACK,GOALS,PROGRESS,SETBACKS,COMPACT,sceneResources,schedule,fixture,expandContext,storyCoverage,competingVerbs} from '../experiments/mnemonic/glimmerfable-reference-reset.mjs';
import {sceneResources as parent,fixture as oldFixture} from '../experiments/mnemonic/glimmerfable-contextual-pronouns.mjs';
import {traceFor} from '../experiments/mnemonic/glimmerfable-bass-ben-stories.mjs';
import {compileCountedGrammar} from '../experiments/mnemonic/counted-grammar.mjs';
const cap=s=>s[0].toUpperCase()+s.slice(1)+'.';
function parts(s){
 const g=GOALS.scenes.find(x=>x.id===s.id),f=PROGRESS.scenes.find(x=>x.id===s.id),p=SETBACKS.scenes.find(x=>x.id===s.id).pairs[0],short=COMPACT.scenes.find(x=>x.id===s.id);
 return [cap(g.opening.join(' ')),cap(['then',PACK.aliases[s.characters[0]],p[2],short.adjectives[0].adjective,p[3],'and',...f.actions[0]].join(' ')),cap(short.closing.join(' '))];
}
test('retain narrative gates and exact counts inside existing limits',()=>{
 const r=sceneResources(),p=parent('mixed');
 assert.equal(r.sentences.length,96);assert.equal(r.stories[0].states.length,82);
 assert.deepEqual(r.sentences.filter(s=>/-entry$|-progress$|-resolution$/.test(s.id)),p.sentences.filter(s=>/-entry$|-progress$|-resolution$/.test(s.id)));
 for(const s of PACK.scenes){
  const g=r.sentences.find(x=>x.id===s.id+'-interaction');
  assert.deepEqual(compileCountedGrammar(g.id,g.graph).rows.map(x=>[x.words,x.capacity]),[[4,144n],[5,1152n],[7,384n]]);
  for(let j=0;j<4;j++){
   const n=r.sentences.find(x=>x.id===s.id+'-named-'+j);
   assert.deepEqual(compileCountedGrammar(n.id,n.graph).rows.map(x=>[x.words,x.capacity]),[[3,192n],[4,1536n],[5,2368n],[6,37888n],[7,151552n]]);
  }
 }
 assert.deepEqual(schedule(),[81,83,503,518]);
});
test('every scene and actor resets reference after direct and linked interactions',()=>{
 const trace=traceFor(sceneResources()),old=traceFor(parent('mixed'));
 for(const s of PACK.scenes){
  const [entry,step,end]=parts(s),suffix=[s.verbs[0],s.objects[0]].join(' ');
  const verbs=[...competingVerbs(s.id)];
  for(const [i,id] of s.characters.entries()){
   const actor=PACK.aliases[id],other=PACK.aliases[s.characters[(i+1)%4]];
   const named=cap(actor+' '+suffix),otherNamed=cap(other+' '+suffix),pronoun=cap('they '+suffix),fragment=cap(suffix);
   for(const body of [[actor,verbs[0],other],[actor,'startled',other,'so',other,'flinched']]){
    const marked=cap(['meanwhile',...body].join(' ')),plain=cap(body.join(' '));
    for(const prefix of [[entry,named],[entry,step,named]]){
     const tail=prefix.includes(step)?[end]:[step,end];
     const story=[...prefix,marked,otherNamed,pronoun,...tail].join(' ');
     assert.ok(trace(story));assert.equal(old(story),null);
     const expanded=[...prefix,plain,otherNamed,otherNamed,...tail].join(' ');
     assert.equal(expandContext(story,trace).text,expanded);
     const row=storyCoverage(story,trace);assert.equal(row.markedInteractions,1);assert.equal(row.interactionClauses,1);
     for(const c of [pronoun,fragment])assert.equal(trace([...prefix,marked,c,...tail].join(' ')),null);
     assert.equal(trace([...prefix,plain,...tail].join(' ')),null);
     assert.equal(trace([...prefix,cap('meanwhile '+actor+' '+suffix),...tail].join(' ')),null);
    }
   }
   assert.ok(trace([entry,named,pronoun,fragment,step,end].join(' ')));
  }
 }
});
test('matched public fixtures',()=>{
 for(const n of [32,33])for(let i=0;i<64;i++)assert.equal(fixture(n,i),oldFixture(n,i));
});
