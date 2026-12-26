import test from 'node:test';
import assert from 'node:assert/strict';
import {minimizeGrammar,grammarSize} from '../experiments/mnemonic/grammar-minimization.mjs';
import {checkLanguageInclusion} from '../experiments/mnemonic/grammar-language-policy.mjs';
import {compileCountedGrammar} from '../experiments/mnemonic/counted-grammar.mjs';
test('minimization merges identical suffix languages and preserves all paths',()=>{
 const graph={start:'root',nodes:{root:{accept:false,edges:[{words:['blue'],to:'a'},{words:['red'],to:'b'}]},a:{accept:false,edges:[{words:['cats'],to:'end'},{words:['dogs'],to:'end'}]},b:{accept:false,edges:[{words:['dogs','cats'],to:'end2'}]},end:{accept:true,edges:[]},end2:{accept:true,edges:[]}}};
 const before=JSON.stringify(graph),out=minimizeGrammar(graph);
 assert.equal(grammarSize(out).nodes,3);
 assert.ok(grammarSize(out).tokens<grammarSize(graph).tokens);
 assert.ok(checkLanguageInclusion(graph,[out]).included);
 assert.ok(checkLanguageInclusion(out,[graph]).included);
 const row=compileCountedGrammar('fixture',out).rows[0];
 assert.equal(row.capacity,4n);
 for(let i=0n;i<row.capacity;i++)assert.equal(row.rankWords(row.unrankWords(i)),i);
 assert.equal(JSON.stringify(graph),before);
 assert.deepEqual(minimizeGrammar(graph),out);
});
test('acceptance at an intermediate state must remain distinct',()=>{
 const graph={start:'root',nodes:{root:{accept:false,edges:[{words:['red'],to:'a'},{words:['blue'],to:'b'}]},a:{accept:true,edges:[{words:['cats'],to:'end'}]},b:{accept:false,edges:[{words:['cats'],to:'end'}]},end:{accept:true,edges:[]}}};
 const out=minimizeGrammar(graph);
 assert.equal(grammarSize(out).nodes,4);
 assert.ok(checkLanguageInclusion(graph,[out]).included);
 assert.ok(checkLanguageInclusion(out,[graph]).included);
});
