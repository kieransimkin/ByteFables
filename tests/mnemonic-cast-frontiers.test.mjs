import test from 'node:test';
import assert from 'node:assert/strict';
import {castFrontiers} from '../experiments/mnemonic/cast-frontiers.mjs';
const sizes=[32,33,256,264];
function row(name,words,repetition=0){
 return {name,id:name,certificate:{status:'construction-verified',checksumBits:32,sizes:sizes.map((size,i)=>({size,maxWords:words[i]}))},validation:{status:'tested'},holdoutBySize:Object.fromEntries(sizes.map((size,i)=>[size,{stories:48,maxWords:words[i],worstDuplicateClauseFraction:repetition}]))};
}
test('frontier separates naming families and preserves length/repetition tradeoffs and ties',()=>{
 const a=row('quirky-carlos-snail-a',[70,72,450,465]),b=row('quirky-carlos-snail-b',[69,73,450,465]),c=row('quirky-carlos-snail-c',[71,74,451,466]),d=row('quirky-carlos-snail-d',[68,71,440,455],.1),e=row('quirky-carlos-snail-e',[70,72,450,465]);
 const full=row('quirky-carlos-snail-full-names',[90,92,590,610]),crew=row('quirky-bass-ben-crew',[105,107,740,760]);
 const result=castFrontiers([a,b,c,d,e,full,crew]);
 assert.deepEqual(result.aliases.frontier.map(r=>r.name),[d,b,a,e].map(r=>r.name));
 assert.deepEqual(result.aliases.bestBySize[32],{words:68,candidates:[d.name]});
 assert.equal(result.fullNames.frontier[0].name,full.name);
 assert.equal(result.crew.frontier[0].name,crew.name);
 const bad=structuredClone(a);bad.holdoutBySize[32].stories=47;
 assert.throws(()=>castFrontiers([bad,full,crew]));
});
