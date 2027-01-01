import test from 'node:test';
import assert from 'node:assert/strict';
import {structuralCapacity,structuralReceipt,familyMachine,FAMILIES} from '../experiments/mnemonic/glimmerfable-structural-capacity.mjs';
test('exact structural mass distinguishes nominal availability from dominance',()=>{
 const machine=[{accept:false,edges:[{to:1,words:2,mass:1n,family:null}]},{accept:true,edges:[{to:1,words:2,mass:100n,family:'pair'},{to:1,words:3,mass:1n,family:'event'},{to:1,words:5,mass:1n,family:'scene-event'}]}];
 const rows=structuralCapacity(machine,8);
 assert.equal(rows[7].total,201n);
 assert.equal(rows[7].diverse,200n);
 assert.deepEqual(rows[7].presence,{pair:200n,event:200n,'scene-event':1n,'described-command':0n});
 assert.deepEqual(rows[7].fragments,[{count:1,mass:1n},{count:2,mass:200n}]);
 assert.equal(rows[8].total,1000001n);
 assert.equal(rows[8].presence.event,1n);
 assert.equal(rows[8].presencePartsPerMillion.event,0);
 assert.equal(rows[1].diversePartsPerMillion,null);
});
test('stateful family masks and fragment counts agree with exhaustive path enumeration',()=>{
 const e=(to,words,mass,family)=>({to,words,mass,family});
 const machine=[{accept:false,edges:[e(1,2,2n,null),e(1,3,1n,null)]},{accept:true,edges:[e(1,2,2n,'pair'),e(2,2,3n,'pair'),e(1,3,2n,'event'),e(1,4,1n,'scene-event')]},{accept:false,edges:[e(1,3,1n,'described-command'),e(1,2,1n,'pair')]}];
 const max=13,expected=Array.from({length:max+1},()=>new Map());
 function visit(state,words,mass,mask,n){
  if(words>max)return;
  if(machine[state].accept){const key=mask+':'+n;expected[words].set(key,(expected[words].get(key)??0n)+mass);}
  for(const x of machine[state].edges)visit(x.to,words+x.words,mass*x.mass,mask|(x.family===null?0:1<<FAMILIES.indexOf(x.family)),n+Number(x.family!==null));
 }
 visit(0,0,1n,0,0);
 for(const row of structuralCapacity(machine,max)){
  const m=expected[row.words],sum=xs=>xs.reduce((a,b)=>a+b,0n);
  assert.equal(row.total,sum([...m.values()]));
  for(const x of row.masks){const mask=x.families.reduce((n,f)=>n|(1<<FAMILIES.indexOf(f)),0);assert.equal(x.mass,sum([...m].filter(([k])=>+k.split(':')[0]===mask).map(([,n])=>n)));}
  for(const x of row.fragments)assert.equal(x.mass,sum([...m].filter(([k])=>+k.split(':')[1]===x.count).map(([,n])=>n)));
  assert.equal(sum(row.masks.map(x=>x.mass)),row.total);
  assert.equal(sum(row.fragments.map(x=>x.mass)),row.total);
 }
});
test('compiled grammar receipt checks exact counts and refuses inconsistent totals',()=>{
 const graph=ws=>({start:'0',nodes:Object.fromEntries(Array.from({length:ws.length+1},(_,i)=>[String(i),{accept:i===ws.length,edges:i===ws.length?[]:[{words:[ws[i]],to:String(i+1)}]}]))});
 const resource={sentences:[{id:'opening',graph:graph(['carlos','jumped'])},{id:'pair',graph:graph(['silver','bell'])},{id:'branching-events',graph:graph(['ben','found','bell'])}],stories:[{id:'story',states:[{accept:false,edges:[{grammar:'opening',to:1,maxWords:2}]},{accept:true,edges:[{grammar:'pair',to:1,maxWords:2},{grammar:'branching-events',to:1,maxWords:3}]}]}]};
 const tail=[1n];for(let i=1;i<=10;i++)tail.push((tail[i-2]??0n)+(tail[i-3]??0n));
 const total=[0n,0n,...tail];
 assert.equal(familyMachine(resource)[0].edges[0].family,null);
 const receipt=structuralReceipt(resource,total,[7,8]);
 assert.equal(receipt[0].total,'2');assert.equal(receipt[0].diverse,'2');
 const wrong=[...total];wrong[7]++;
 assert.throws(()=>structuralReceipt(resource,wrong,[7,8]));
});
