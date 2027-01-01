import test from 'node:test';
import assert from 'node:assert/strict';
import {inventory,coverageStatus} from '../experiments/mnemonic/glimmerfable-universe-coverage.mjs';
test('known roster covers all eight official crew and two additional established characters',()=>{
 assert.equal(inventory.characters.filter(x=>x.evidence==='official-crew').length,8);
 assert.equal(new Set(inventory.characters.map(x=>x.id)).size,10);
 const x=coverageStatus({characterIds:['bass-ben','carlos-the-bat','go-faster-snail']});
 assert.equal(x.missingCharacters.length,7);
 assert.equal(x.missingSettings.length,inventory.settings.length);
 assert.equal(x.finalModelEligible,false);
});
test('even complete declared snapshot coverage is not proof of full-universe readiness',()=>{
 const x=coverageStatus({characterIds:inventory.characters.map(x=>x.id),settingIds:inventory.settings.map(x=>x.id)});
 assert.deepEqual(x.missingCharacters,[]);assert.deepEqual(x.missingSettings,[]);
 assert.ok(x.blockers.length);assert.equal(x.finalModelEligible,false);
});
