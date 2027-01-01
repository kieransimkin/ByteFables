import test from 'node:test';
import assert from 'node:assert/strict';
import {PACK,GOALS,PROGRESS,SETBACKS,COMPACT,SIGNATURES,sceneResources,schedule,fixture,expandContext,storyCoverage} from '../experiments/mnemonic/glimmerfable-signature-actions.mjs';
import {sceneResources as parent,fixture as oldFixture} from '../experiments/mnemonic/glimmerfable-reference-reset.mjs';
import {traceFor,counts} from '../experiments/mnemonic/glimmerfable-bass-ben-stories.mjs';
import {compileCountedGrammar} from '../experiments/mnemonic/counted-grammar.mjs';
const cap=s=>s[0].toUpperCase()+s.slice(1)+'.';
function parts(s){
 const g=GOALS.scenes.find(x=>x.id===s.id),f=PROGRESS.scenes.find(x=>x.id===s.id),p=SETBACKS.scenes.find(x=>x.id===s.id).pairs[0],short=COMPACT.scenes.find(x=>x.id===s.id);
 return [cap(g.opening.join(' ')),cap(['then',PACK.aliases[s.characters[0]],p[2],short.adjectives[0].adjective,p[3],'and',...f.actions[0]].join(' ')),cap(short.closing.join(' '))];
}
test('signature action counts and unchanged narrative automaton',()=>{
 const p=parent(),r=sceneResources();assert.deepEqual(r.stories,p.stories);
 assert.deepEqual(r.sentences.filter(x=>!/-named-|-implicit-/.test(x.id)),p.sentences.filter(x=>!/-named-|-implicit-/.test(x.id)));
 const rows=g=>new Map(compileCountedGrammar(g.id,g.graph).rows.map(x=>[x.words,x.capacity]));
 for(const [i,g] of r.sentences.entries()){
  if(!/-named-|-implicit-/.test(g.id))continue;
  const a=rows(p.sentences[i]),b=rows(g),implicit=g.id.includes('-implicit-');
  for(let w=1;w<=7;w++){
   const delta=implicit?({1:8n,2:72n,3:64n}[w]??0n):({2:8n,3:64n}[w]??0n);
   assert.equal((b.get(w)??0n)-(a.get(w)??0n),delta);
  }
 }
 const a=counts(p,35),b=counts(r,35);assert.ok(b.every((n,i)=>n>=a[i]));
 assert.deepEqual(schedule(),[76,78,461,475]);
});
test('all actor-specific verbs and modifiers bind in both phases',()=>{
 const trace=traceFor(sceneResources()),old=traceFor(parent());
 for(const s of PACK.scenes){
  const [entry,step,end]=parts(s);
  for(const character of s.characters){
   const a=PACK.aliases[character],f=SIGNATURES.roles.find(x=>x.character===character);
   for(const verb of f.verbs)for(const adv of ['',...f.adverbs]){
    const body=[verb,adv].filter(Boolean).join(' '),named=cap(a+' '+body),implicit=cap(body),pronoun=cap('they '+body);
    assert.ok(trace([entry,named,implicit,pronoun,step,end].join(' ')));
    assert.ok(trace([entry,step,named,implicit,pronoun,end].join(' ')));
    assert.equal(old([entry,named,step,end].join(' ')),null);
    assert.equal(trace([entry,implicit,step,end].join(' ')),null);
    assert.equal(trace([entry,named,step,pronoun,end].join(' ')),null);
   }
   const named=cap(a+' '+f.verbs[0]),fragment=cap(f.verbs[1]),pronoun=cap('they '+f.verbs[2]);
   const story=[entry,named,fragment,pronoun,step,end].join(' ');
   const row=storyCoverage(story,trace);assert.equal(row.signatureClauses,3);assert.equal(row.fragmentClauses,1);assert.equal(row.pronounClauses,1);assert.ok(row.characterIds.includes(character));
   assert.equal(expandContext(story,trace).text,[entry,named,cap(a+' '+f.verbs[1]),cap(a+' '+f.verbs[2]),step,end].join(' '));
  }
 }
});
test('collision guard and matched fixtures',()=>{
 const bad=structuredClone(SIGNATURES),s=PACK.scenes[0];bad.roles.find(x=>x.character===s.characters[0]).verbs[0]=s.verbs[0];assert.throws(()=>sceneResources(bad));
 for(const n of [32,33])for(let i=0;i<64;i++)assert.equal(fixture(n,i),oldFixture(n,i));
});
