import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {makeCrewSeed,crewValidator,crewDisplay,crewRestore,crewDiagnostics,exactCrewReference} from '../experiments/mnemonic/crew-cast.mjs';
import {compileGenome,syntheticFixtures} from '../experiments/mnemonic/functional-genome.mjs';
import {verifyConstruction} from '../experiments/mnemonic/functional-certificate.mjs';
const read=n=>JSON.parse(readFileSync(new URL('../experiments/mnemonic/'+n,import.meta.url)));
const roster=read('bass-ben-crew-v0.json'),policy=read('named-cast-policy-v0.json');
test('complete named crew has exact recovery and every character appears in each cycle',()=>{
 const g=makeCrewSeed(roster,policy),c=compileGenome(g),cert=verifyConstruction(g),v=crewValidator(roster,policy);
 assert.equal(cert.status,'construction-verified',JSON.stringify(cert));assert.equal(cert.checksumBits,32);
 assert.ok(exactCrewReference(g,roster,policy));
 for(const x of syntheticFixtures(0)){
  const t=c.run('encode',[x]).value;assert.equal(t.tag,'some');assert.ok(v(t.value));
  const d=crewDisplay(roster,t.value);assert.equal(crewRestore(roster,d),t.value);
  for(const ch of roster.characters)assert.ok(d.includes(ch.name+' '),ch.name);
  assert.equal(crewDiagnostics(roster,policy,t.value).distinctActors,10);
  assert.deepEqual(c.run('decode',[t.value]).value,{tag:'some',value:x});
  const cs=t.value.slice(0,-1).split('. ');assert.ok(!v(cs.slice(1).join('. ')+'.'));
  assert.ok(!v([cs[1],cs[0],...cs.slice(2)].join('. ')+'.'));
 }
});
