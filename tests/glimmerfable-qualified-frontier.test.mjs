import test from 'node:test';
import assert from 'node:assert/strict';
import {pareto,tally,VIEWS} from '../experiments/mnemonic/glimmerfable-qualified-frontier.mjs';
test('non-dominance preserves tradeoffs and ties; removes dominated rows',()=>{
 const rows=[{key:'short',words:22,correct:0},{key:'robust',words:24,correct:2},{key:'dominated',words:25,correct:2},{key:'tie',words:24,correct:2},{key:'bad',words:23,correct:0}];
 assert.deepEqual(pareto(rows,[{field:'words',direction:-1},{field:'correct',direction:1}]),['robust','short','tie']);
 assert.throws(()=>pareto(rows,[{field:'missing',direction:1}]));
 assert.throws(()=>pareto(rows,[{field:'words',direction:0}]));
 assert.deepEqual(pareto([],VIEWS.recovery),[]);
});
test('evidence accounting separates ambiguity, budget and wrong payloads',()=>{
 const rows=['correct-repair','correct-direct','payload-ambiguous','budget','wrong-repair','wrong-direct','invalid','no-valid-payload'].map(outcome=>({outcome}));
 const r=tally(rows,8);assert.equal(r.correct,2);assert.equal(r.wrong,2);assert.equal(r.outcomes.budget,1);
 assert.throws(()=>tally(rows,9));assert.throws(()=>tally([{outcome:'unknown'}],1));
});
