import test from 'node:test';
import assert from 'node:assert/strict';
import {assignments,buildStudy,packets,distance,scoreResponse,summarize} from '../experiments/mnemonic/compact23-recall.mjs';
const some=value=>({tag:'some',value}),none={tag:'none'};
function fakeCodec(prefix){
 const map=new Map();
 return {encode(x){const text=prefix+' '+x.split('').map(c=>String.fromCharCode(97+parseInt(c,16))).join('')+'.';map.set(text,x);return text;},
  decode(t){return map.has(t)?some(map.get(t)):none;},
  decodeFlat(t){const canonical=t[0]?.toUpperCase()+t.slice(1)+'.';return this.decode(canonical);}};
}
const codecs={compact23:fakeCodec('Blue'),control24:fakeCodec('Red')};
test('every cohort balances each payload and presentation position across codecs',()=>{
 const rows=assignments(0),counts=new Map();
 assert.equal(new Set(rows.map(r=>r.slot)).size,8);
 for(const row of rows){
  assert.equal(new Set(row.items.map(x=>x.item)).size,4);
  assert.equal(row.items.filter(x=>x.codec==='compact23').length,2);
  row.items.forEach((x,pos)=>{const k=[x.item,x.codec,pos].join(':');counts.set(k,(counts.get(k)??0)+1);});
 }
 assert.equal(counts.size,32);assert.ok([...counts.values()].every(x=>x===1));
});
test('blinded participant packets omit payload, codec and answer from recall',()=>{
 const key=buildStudy(codecs,1),s=key.slots[0],p=packets(s);
 for(const r of p.learning.items)assert.deepEqual(Object.keys(r).sort(),['id','position','ratings','text']);
 for(const r of p.recall.items){assert.equal(r.response,null);assert.ok(!('text' in r));assert.ok(!('codec' in r));assert.ok(!('payload' in r));}
 assert.equal(p.recall.slot,s.slot);
});
test('word edit distance distinguishes omitted, substituted and transposed words',()=>{
 assert.equal(distance(['a','b'],['a','b']),0);
 assert.equal(distance(['a','b'],['a']),1);
 assert.equal(distance(['a','b'],['c','b']),1);
 assert.equal(distance(['a','b'],['b','a']),2);
});
test('exact words, punctuation and payload recovery are separate outcomes',()=>{
 const expected=buildStudy(codecs,1).slots[0].items[0];
 const canonical=scoreResponse(expected,expected.text,codecs);
 assert.ok(canonical.exactCanonical&&canonical.exactWords&&canonical.strictRecovery&&canonical.wordOnlyRecovery);
 const flat=scoreResponse(expected,expected.text.toLowerCase().replace('.',''),codecs);
 assert.ok(!flat.exactCanonical&&flat.exactWords&&!flat.strictRecovery&&flat.wordOnlyRecovery);
 const blank=scoreResponse(expected,'',codecs);
 assert.ok(!blank.exactWords&&!blank.strictRecovery&&!blank.wordOnlyRecovery);
 assert.equal(blank.wordErrorRate,1);
});
function submitted(s){
 const {recall:r}=packets(s);
 Object.assign(r,{studyEndedAt:'2026-01-01T12:00:00.000Z',recallStartedAt:'2026-01-02T12:00:00.000Z',recallEndedAt:'2026-01-02T12:05:00.000Z',followedProtocol:true});
 r.items.forEach((x,i)=>{x.response=s.items[i].text;});return r;
}
test('eligible paired summaries distinguish missing responses from failed attempts',()=>{
 const key=buildStudy(codecs,1),a=submitted(key.slots[0]),b=submitted(key.slots[1]),late=submitted(key.slots[2]);
 b.items[0].response=null;b.items[1].response='';
 late.recallStartedAt='2026-01-02T20:00:00.000Z';late.recallEndedAt='2026-01-02T20:05:00.000Z';
 const r=summarize(key,[a,b,late],codecs);
 assert.equal(r.plannedSlots,8);assert.equal(r.submittedSlots,3);assert.equal(r.missingSlots,5);
 assert.equal(r.eligibleSlots,2);assert.equal(r.completeEligiblePairs,1);
 assert.equal(r.eligible.compact23.attempted+r.eligible.control24.attempted,7);
 assert.equal(r.eligible.compact23.missing+r.eligible.control24.missing,1);
 assert.equal(r.eligible.compact23.exactWords.count+r.eligible.control24.exactWords.count,6);
 assert.equal(r.pairedMeanDelta23Minus24.exactWords,0);
 assert.equal(r.observations.length,12);
 assert.ok(r.observations.every(x=>Number.isInteger(x.cohort)&&typeof x.itemId==='string'&&x.itemId.length===24));
 assert.ok(r.observations.every(x=>!('response' in x)&&!('payload' in x)&&!('text' in x)));
 assert.ok(r.observations.some(x=>x.responseStatus==='missing'));
 assert.ok(r.observations.some(x=>x.responseStatus==='blank-attempt'));
 assert.ok(r.observations.every(x=>typeof x.delayHours==='number'&&x.followedProtocol===true));
 assert.throws(()=>summarize(key,[a,a],codecs),/duplicate slot/);
 const bad=structuredClone(key);bad.slots[0].items[0].text='Tampered.';
 assert.throws(()=>summarize(bad,[a],codecs));
});

test('payload-unique route adds recovery without overwriting legacy scores or leaking decoded bytes',()=>{
 const expected={codec:'compact23',payload:'aa',text:'A b. C d e.'};
 const codec={decode:()=>none,decodeFlat:()=>none,
  inspectPayloadUnique(t){assert.equal(t,'a b c d e');return {status:'unique-payload',payload:'aa'};}};
 const old=scoreResponse(expected,'a b c d e',{compact23:{decode:()=>none,decodeFlat:()=>none}});
 const fresh=scoreResponse(expected,'a b c d e',{compact23:codec});
 assert.deepEqual(Object.fromEntries(Object.keys(old).map(k=>[k,fresh[k]])),old);
 assert.equal(fresh.payloadUniqueRecovery,true);
 assert.equal(fresh.payloadUniqueWrongAccepted,false);
 assert.equal(fresh.payloadUniqueStatus,'unique-payload');
 assert.ok(!('payload' in fresh));
 for(const status of ['payload-ambiguous','budget','no-valid-payload','invalid']){
  const x=scoreResponse(expected,'a b c d e',{compact23:{...codec,inspectPayloadUnique:()=>({status})}});
  assert.equal(x.payloadUniqueRecovery,false);assert.equal(x.payloadUniqueWrongAccepted,false);
 }
 const wrong=scoreResponse(expected,'a b c d e',{compact23:{...codec,inspectPayloadUnique:()=>({status:'unique-payload',payload:'bb'})}});
 assert.equal(wrong.payloadUniqueWrongAccepted,true);
 assert.equal(wrong.wrongPayloadAccepted,false);
 assert.throws(()=>scoreResponse(expected,'a b c d e',{compact23:{...codec,decodeFlat:()=>some('bb')}}),/disagrees/);
});
