import test from 'node:test';
import assert from 'node:assert/strict';
import {auditExclusions,removeWords,narrativeGraph,trimFusion} from '../experiments/mnemonic/style-refinement.mjs';
import {compileCountedGrammar} from '../experiments/mnemonic/counted-grammar.mjs';
import {checkLanguageInclusion} from '../experiments/mnemonic/grammar-language-policy.mjs';
import {vocabulary,frameCeilings} from '../experiments/mnemonic/style-tailoring.mjs';
const g={start:'root',nodes:{root:{accept:false,edges:[{words:['cats','lamps'],to:'action'},{words:['paint'],to:'object'},{words:['rusty'],to:'actor'}]},
 actor:{accept:false,edges:[{words:['cats','lamps'],to:'action'}]},action:{accept:false,edges:[{words:['dance'],to:'end'},{words:['paint'],to:'object'}]},
 object:{accept:false,edges:[{words:['cups','dover'],to:'end'}]},end:{accept:true,edges:[]}}};
const profile={syntax:'compact-v1',modifiers:['rusty'],groups:[{actors:['cats','lamps']}]};
function texts(graph){const result=[];for(const row of compileCountedGrammar('test',graph).rows)for(let i=0n;i<row.capacity;i++)result.push(row.unrankWords(i).join(' '));return result.sort();}
test('narrative restriction removes imperative roots and preserves longer shared paths',()=>{
 const a=narrativeGraph(g,profile,2),b=narrativeGraph(g,profile,3),c=narrativeGraph(g,profile,4);
 assert.ok(checkLanguageInclusion(a,[g]).included);assert.ok(checkLanguageInclusion(b,[a]).included);
 assert.deepEqual(texts(a),texts(g).filter(s=>!s.startsWith('paint ')));
 assert.deepEqual(texts(b),texts(a).filter(s=>s.split(' ').length>=3));
 assert.deepEqual(texts(c),texts(b).filter(s=>s.split(' ').length>=4));
 assert.equal(narrativeGraph(g,profile,6),null);
 assert.ok(texts(g).includes('paint cups'));
});
test('hard exclusion applies to every accepted path, without mutating the source',()=>{
 const a=removeWords(g,new Set(['cats','dover']));
 assert.deepEqual(a.removed,['cats','dover']);
 assert.deepEqual(texts(a.graph),texts(g).filter(s=>!s.split(' ').some(w=>['cats','dover'].includes(w))));
 assert.ok(checkLanguageInclusion(a.graph,[g]).included);
 assert.ok(vocabulary(g).includes('dover'));assert.ok(!vocabulary(a.graph).includes('dover'));
});
test('audit digests and data are checked',()=>{
 const a={schema:'BFL-style-lexical-audit/0',provenance:{evidenceSha256:['digest']},excluded:{dover:['name']}};
 assert.deepEqual([...auditExclusions(a,['digest'])],['dover']);
 assert.throws(()=>auditExclusions(a,['wrong']),/provenance/);
 assert.throws(()=>auditExclusions({...a,excluded:{dover:[]}},['digest']),/entry/);
});
test('fusion role trim retains only original tokens and leaves other groups unchanged',()=>{
 const p={extraPairs:[{id:'theme',first:['dragon'],second:['lamp']},{id:'fusion',first:['dover','lamp','bowl','cup'],second:['lamp','bowl']}]};
 const e={schema:'BFL-lexical-evidence/0',provenance:{fixture:true},words:Object.fromEntries(['dover','lamp','bowl','cup'].map((w,i)=>[w,{zipf:3+i,syllables:1,phones:['K AE '+['T','L','N','M'][i]],sensory:3}]))};
 const t=trimFusion(p,e,new Set(['dover']),.5,'first');
 assert.deepEqual(t.extraPairs[0],p.extraPairs[0]);assert.deepEqual(t.extraPairs[1].first,['bowl','cup']);
 assert.deepEqual(t.extraPairs[1].second,p.extraPairs[1].second);assert.equal(p.extraPairs[1].first.length,4);
});
