import test from 'node:test';
import assert from 'node:assert/strict';
import {vocabularyPruneOptions,proposeGlobalPrune,describeGlobalPrune} from '../experiments/mnemonic/directed-vocabulary-pruning.mjs';
import {lexicalConfusions} from '../experiments/mnemonic/lexical-fitness.mjs';
const entry=phones=>({zipf:0,sensory:null,syllables:1,phones});
const table={schema:'BFL-lexical-evidence/0',provenance:{fixture:true},words:{pear:entry(['P EH R']),pair:entry(['P EH R']),pare:entry(['P EH R']),moon:entry(['M UW N']),fish:entry(['F IH SH'])}};
const genome={program:{immutable:true},resources:{sentences:[{graph:{nodes:{a:{edges:[{to:'b',words:['pear','moon']},{to:'c',words:['pair','fish']}]},b:{edges:[{to:'d',words:['pear','fish']}]},c:{edges:[{to:'d',words:['pare']}]}}}}]}};
test('global pruning preserves topology, never empties a singleton, and removes all occurrences',()=>{
 const options=vocabularyPruneOptions(genome,table);
 assert.ok(!options.some(x=>x.word==='pare'));
 assert.deepEqual(options.find(x=>x.word==='pear'),{word:'pear',edgeCount:2,homophonePartners:2});
 const next=proposeGlobalPrune(genome,table,n=>n-1,'homophone-directed');
 assert.deepEqual(describeGlobalPrune(genome,next,table),{word:'pear',edgeCount:2,homophonePartners:2,status:'proposed'});
 assert.equal(lexicalConfusions(table,genome).confusable.size,3);
 assert.equal(lexicalConfusions(table,next).confusable.size,2);
 assert.equal(next.resources.sentences[0].graph.nodes.a.edges[0].words[0],'moon');
 assert.equal(next.resources.sentences[0].graph.nodes.b.edges[0].words[0],'fish');
 assert.equal(genome.resources.sentences[0].graph.nodes.b.edges[0].words.length,2);
 assert.deepEqual(next.program,genome.program);
});
test('random control uses eligible types, no directed fallback when collision absent',()=>{
 const x=proposeGlobalPrune(genome,table,()=>0,'random-type');
 assert.equal(describeGlobalPrune(genome,x,table).word,'fish');
 const clean={resources:{sentences:[{graph:{nodes:{a:{edges:[{words:['fish','moon']}]}}}}]}};
 assert.deepEqual(proposeGlobalPrune(clean,table,()=>{throw Error('No RNG expected')},'homophone-directed'),clean);
 assert.equal(describeGlobalPrune(clean,clean,table).status,'no-eligible-type');
 assert.throws(()=>proposeGlobalPrune(genome,table,()=>-1,'random-type'));
});

test('weighted pruning samples positive partner counts exactly and preserves protected words',()=>{
 const options=vocabularyPruneOptions(genome,table),total=options.reduce((s,x)=>s+x.homophonePartners,0),counts={};
 for(let i=0;i<total;i++){const result=proposeGlobalPrune(genome,table,n=>{assert.equal(n,total);return i;},'homophone-weighted');const word=describeGlobalPrune(genome,result,table).word;counts[word]=(counts[word]??0)+1;}
 assert.deepEqual(counts,Object.fromEntries(options.filter(x=>x.homophonePartners>0).map(x=>[x.word,x.homophonePartners])));
 const clean={resources:{sentences:[{graph:{nodes:{a:{edges:[{words:['fish','moon']}]}}}}]}};
 assert.deepEqual(proposeGlobalPrune(clean,table,()=>{throw Error('No draw')},'homophone-weighted'),clean);
 assert.throws(()=>proposeGlobalPrune(genome,table,n=>n,'homophone-weighted'));
});
