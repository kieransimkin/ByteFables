import test from 'node:test';
import assert from 'node:assert/strict';
import { regularPlural, pluralProposals, densityPacks, loadDensitySources } from '../experiments/mnemonic/density.mjs';
import { lexicalAnnotations } from '../experiments/mnemonic/conditional-profiles.mjs';
import { PACK_IDS, plan, encodeRank, decodeRank } from '../experiments/mnemonic/candidate.mjs';
test('regular inflection is deliberately conservative and auditable',()=>{
 assert.equal(regularPlural('berry'),'berries');assert.equal(regularPlural('box'),'boxes');
 assert.equal(regularPlural('dog'),'dogs');assert.equal(regularPlural('wolf'),null);
 assert.equal(regularPlural('dogs'),null);
 assert.deepEqual(pluralProposals(['dog','dogs','box']),[{index:0,singular:'dog',plural:'dogs',attested:true},{index:2,singular:'box',plural:'boxes',attested:false}]);
});
test('density stress candidates remain unregistered and exactly reversible',()=>{
 const {lists}=loadDensitySources();
 for(const c of densityPacks(lists,lexicalAnnotations())){
  assert.ok(!PACK_IDS.includes(c.id));
  const all=[...c.roles.noun,...c.roles.verb,...c.roles.adj];assert.equal(new Set(all).size,all.length);
  for(const bits of [264,288,2056,2080,2120,2144]){
   const p=plan(c.pack,bits);
   for(const x of [0n,1n,p.target/2n,p.target-1n])assert.equal(decodeRank(p,encodeRank(p,x)),x);
  }
 }
});
