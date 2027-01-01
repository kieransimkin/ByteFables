import test from 'node:test';
import assert from 'node:assert/strict';
import {PACK,GOALS,PROGRESS,SETBACKS,COMPACT,MOTIFS,sceneResources,schedule,fixture,storyCoverage} from '../experiments/mnemonic/glimmerfable-catalogue-motifs.mjs';
import {sceneResources as parent,fixture as oldFixture} from '../experiments/mnemonic/glimmerfable-signature-actions.mjs';
import {traceFor,counts} from '../experiments/mnemonic/glimmerfable-bass-ben-stories.mjs';
import {compileCountedGrammar} from '../experiments/mnemonic/counted-grammar.mjs';
const cap=s=>s[0].toUpperCase()+s.slice(1)+'.';
function parts(s){
 const g=GOALS.scenes.find(x=>x.id===s.id),f=PROGRESS.scenes.find(x=>x.id===s.id),p=SETBACKS.scenes.find(x=>x.id===s.id).pairs[0],short=COMPACT.scenes.find(x=>x.id===s.id);
 return [cap(g.opening.join(' ')),cap(['then',PACK.aliases[s.characters[0]],p[2],short.adjectives[0].adjective,p[3],'and',...f.actions[0]].join(' ')),cap(short.closing.join(' '))];
}
test('exact source-linked motif capacity and unchanged gates',()=>{
 const p=parent(),r=sceneResources();assert.deepEqual(r.stories,p.stories);
 assert.deepEqual(r.sentences.filter(x=>!/-named-|-implicit-/.test(x.id)),p.sentences.filter(x=>!/-named-|-implicit-/.test(x.id)));
 const rows=g=>new Map(compileCountedGrammar(g.id,g.graph).rows.map(x=>[x.words,x.capacity]));
 for(const [i,g] of r.sentences.entries()){
  if(!/-named-|-implicit-/.test(g.id))continue;
  const a=rows(p.sentences[i]),b=rows(g),implicit=g.id.includes('-implicit-');
  for(let w=1;w<=7;w++){
   const delta=implicit?({2:16n,3:144n,4:128n}[w]??0n):({3:16n,4:128n}[w]??0n);
   assert.equal((b.get(w)??0n)-(a.get(w)??0n),delta);
  }
 }
 assert.deepEqual(schedule(),[75,77,458,472]);
});
test('all motif choices retain scene and subject binding',()=>{
 const trace=traceFor(sceneResources()),old=traceFor(parent());
 for(const s of PACK.scenes){
  const [entry,step,end]=parts(s),f=MOTIFS.scenes.find(x=>x.scene===s.id);
  for(const character of s.characters){
   const actor=PACK.aliases[character];
   for(const verb of f.verbs)for(const obj of f.objects)for(const adv of ['',...f.adverbs]){
    const body=[verb,obj,adv].filter(Boolean).join(' '),named=cap(actor+' '+body),fragment=cap(body),pronoun=cap('they '+body);
    assert.ok(trace([entry,named,fragment,pronoun,step,end].join(' ')));
    assert.ok(trace([entry,step,named,fragment,pronoun,end].join(' ')));
    assert.equal(old([entry,named,step,end].join(' ')),null);
    assert.equal(trace([entry,fragment,step,end].join(' ')),null);
    assert.equal(trace([entry,named,step,pronoun,end].join(' ')),null);
   }
   const body=f.verbs[0]+' '+f.objects[0],named=cap(actor+' '+body);
   const row=storyCoverage([entry,named,cap(body),cap('they '+body),step,end].join(' '),trace);
   assert.equal(row.motifClauses,3);assert.equal(row.signatureClauses,0);assert.ok(row.characterIds.includes(character));
  }
 }
});
test('source and collision guards; same public fixtures',()=>{
 const bad=structuredClone(MOTIFS);bad.scenes[0].source.url='https://example.com/';assert.throws(()=>sceneResources(bad));
 const clash=structuredClone(MOTIFS);clash.scenes[0].verbs[0]=PACK.scenes[0].verbs[0];assert.throws(()=>sceneResources(clash));
 for(const n of [32,33])for(let i=0;i<64;i++)assert.equal(fixture(n,i),oldFixture(n,i));
});
