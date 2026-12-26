import test from 'node:test';
import assert from 'node:assert/strict';
import {compileGenome,EXPANDED_SCHEMA,EXPANDED_RESOURCE_LIMITS,validateCandidate} from '../experiments/mnemonic/functional-genome.mjs';
import {makeBandSeed} from '../experiments/mnemonic/prefix-bands.mjs';
import {verifyConstruction} from '../experiments/mnemonic/functional-certificate.mjs';
import {canonicalJSON} from '../experiments/mnemonic/functional-ir.mjs';
function alphabet(i){let a='';for(let j=0;j<5;j++){a=String.fromCharCode(97+i%26)+a;i=Math.floor(i/26);}return a;}
function resources(n=22,count=5000){
 const nodes={root:{accept:false,edges:[]},end:{accept:true,edges:[]}};
 const tokens=Array.from({length:count},(_,i)=>'lantern'+alphabet(i));
 for(let i=0;i<n;i++){const id='branch'+i;nodes.root.edges.push({words:['actor'+alphabet(i)],to:id});nodes[id]={accept:false,edges:[{words:tokens,to:'end'}]};}
 return {sentences:[{id:'fixture',graph:{start:'root',nodes}}],stories:[{id:'story',states:[{accept:true,edges:[{grammar:'fixture',to:0,maxWords:2}]}]}]};
}
test('expanded resource schema is explicit and legacy size gate stays unchanged',()=>{
 const r=resources(),small=makeBandSeed(r),big=makeBandSeed(r,{expandedResources:true});
 assert.ok(canonicalJSON(small).length>1000000);
 assert.equal(small.schema,'BFL/0');assert.equal(big.schema,EXPANDED_SCHEMA);
 assert.throws(()=>compileGenome(small),/Genome exceeds 1 MB/);
 const c=compileGenome(big);assert.equal(verifyConstruction(big).status,'construction-verified');
 const payload='00'.repeat(32),out=c.run('encode',[payload]).value;
 assert.equal(out.tag,'some');assert.deepEqual(c.run('decode',[out.value]).value,{tag:'some',value:payload});
 assert.throws(()=>makeBandSeed(r,{expandedResources:'yes'}),/Invalid expanded/);
});
test('expanded token occurrence limit independently rejects overly duplicated graphs',()=>{
 const r=resources(101,5000),g=makeBandSeed(r,{expandedResources:true});
 // Shorter words keep this test beneath the independent JSON limit.
 const words=Array.from({length:5000},(_,i)=>alphabet(i));
 for(const n of Object.values(r.sentences[0].graph.nodes))if(n.edges[0]?.to==='end')n.edges[0].words=words;
 const bounded=makeBandSeed(r,{expandedResources:true});
 assert.ok(canonicalJSON(bounded).length<EXPANDED_RESOURCE_LIMITS.jsonChars);
 assert.throws(()=>compileGenome(bounded),/token occurrence budget/);
});
test('same legacy genome keeps its schema and hash while opt-in is a distinct genome',()=>{
 const r=resources(2,10),a=makeBandSeed(r),b=makeBandSeed(r,{expandedResources:true});
 assert.notEqual(compileGenome(a).id,compileGenome(b).id);
 assert.equal(compileGenome(a).id,compileGenome(makeBandSeed(r)).id);
});
