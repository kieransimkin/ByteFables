import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {ALIASES,resolveOrder,publicFixture,preview,recoverPreview} from '../experiments/mnemonic/glimmerfable-public-preview.mjs';
import {ORDERS,HEADS} from '../experiments/mnemonic/glimmerfable-live-priority.mjs';
const ids=Array.from({length:10},(_,i)=>i.toString(16).repeat(64));
function setup(){
 const f=publicFixture(32,0);
 const models=new Map(ids.map((id,i)=>[id,{id,run(op,args){
  const text=['Ants ran.','Bears ran.','Cats ran.','Dogs ran.','Eels ran.','Frogs ran.','Geese ran.','Hares ran.','Ibises ran.','Jays ran.'][i];
  if(op==='encode'){assert.equal(args[0],f.payload);return {value:{tag:'some',value:text}};}
  assert.equal(op,'decode');return {value:args[0]===text?{tag:'some',value:f.payload}:{tag:'none'}};
 }}]));
 const bounds=new Map(ids.map(id=>[id,[{size:32,maxWords:2}]]));
 const score=new Map(ids.map((id,i)=>[id,()=>Object.fromEntries(HEADS.map(k=>[k,k==='coherent'?i/10:k==='absurd'?(9-i)/10:.5]))]));
 return {panel:{models:ids.map(id=>({id}))},models,bounds,score};
}
test('named priorities and all exact orders resolve without ambiguity',()=>{
 assert.equal(Object.keys(ALIASES).length,6);
 for(const order of ORDERS)assert.deepEqual(resolveOrder(order.join('/')),order);
 assert.equal(resolveOrder('absurd')[0],'absurd');
 assert.throws(()=>resolveOrder('constructor'));
 assert.throws(()=>publicFixture(64,0));assert.throws(()=>publicFixture(32,-1));
 assert.throws(()=>publicFixture(32,32));assert.throws(()=>publicFixture('32',0));
});
test('public preview evaluates requested pool, preserves ties and verifies every candidate',()=>{
 const loaded=setup();
 const r=preview(loaded,32,0,'glimmer',['coherence','absurd','diligent']);
 assert.equal(r.candidatesEvaluated,8);assert.equal(r.profiles[0].winners[0].genomeId,ids[9]);
 assert.equal(r.profiles[1].winners[0].genomeId,ids[2]);
 assert.equal(r.profiles[0].winners[0].explicitRecovery,true);
 const all=preview(loaded,32,0,'all',['absurd']);
 assert.equal(all.candidatesEvaluated,10);assert.equal(all.profiles[0].winners[0].genomeId,ids[0]);
 for(const id of ids)loaded.score.set(id,()=>Object.fromEntries(HEADS.map(k=>[k,.5])));
 assert.equal(preview(loaded,32,0,'glimmer',['compact']).profiles[0].winners.length,8);
 assert.throws(()=>preview(loaded,32,0,'all',['bad']));
 assert.throws(()=>preview(loaded,32,0,'unknown',['compact']));
 assert.throws(()=>preview(loaded,32,0,'all',['compact','compact']));
 assert.throws(()=>preview(loaded,32,0,'all',[]));
});
test('public record recovers exact fixture and rejects wrong story, width, identity and fixture',()=>{
 const loaded=setup(),r=preview(loaded,32,0,'glimmer',['coherence']);
 const {record,textSha256}=r.profiles[0].winners[0];
 assert.equal(createHash('sha256').update(record.text).digest('hex'),textSha256);
 const recovered=recoverPreview(record,32,0,loaded.models);
 assert.equal(recovered.payloadHex,publicFixture(32,0).payload);
 assert.equal(recovered.publicFixtureVerified,true);
 assert.throws(()=>recoverPreview({...record,text:'Other story.'},32,0,loaded.models));
 assert.throws(()=>recoverPreview({...record,genomeId:ids[0]},32,0,loaded.models));
 assert.throws(()=>recoverPreview({...record,genomeId:'f'.repeat(64)},32,0,loaded.models));
 assert.throws(()=>recoverPreview(record,33,0,loaded.models));
 assert.throws(()=>recoverPreview(record,32,1,loaded.models));
});
test('preview fails if even a nonwinning candidate cannot recover or exceeds certified bounds',()=>{
 const loaded=setup();const model=loaded.models.get(ids[2]),run=model.run;
 model.run=(op,args)=>op==='decode'?{value:{tag:'none'}}:run(op,args);
 assert.throws(()=>preview(loaded,32,0,'glimmer',['coherence']));
 model.run=run;loaded.bounds.set(ids[2],[{size:32,maxWords:1}]);
 assert.throws(()=>preview(loaded,32,0,'glimmer',['coherence']));
});
