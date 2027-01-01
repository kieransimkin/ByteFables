import test from 'node:test';
import assert from 'node:assert/strict';
import {openingLabels,identifyOpening,openingRoleMass,universeOpeningReceipt} from '../experiments/mnemonic/glimmerfable-opening-universe-audit.mjs';
import {counts} from '../experiments/mnemonic/glimmerfable-bass-ben-stories.mjs';
const inventory={status:'incomplete-source-inventory',openGaps:['Review pending'],characters:['ben-id','carlos-id','snail-id'].map(id=>({id})),settings:['pond','moon'].map(id=>({id}))};
const labels=openingLabels(inventory,{aliases:{'ben-id':'ben','carlos-id':'carlos','snail-id':'snail'}},{groups:[{setting:'pond'},{setting:'moon'}]});
const scene={start:'r',nodes:{r:{accept:false,edges:[{words:['pond','reeds'],to:'m'}]},m:{accept:false,edges:[{words:['ben','carlos'],to:'e'},{words:['watched'],to:'a'}]},a:{accept:false,edges:[{words:['ben','carlos','fish'],to:'e'}]},e:{accept:true,edges:[]}}};
const actor={start:'r',nodes:{r:{accept:false,edges:[{words:['ben'],to:'m'},{words:['carlos'],to:'n'}]},m:{accept:false,edges:[{words:['danced','jumped'],to:'e'}]},n:{accept:false,edges:[{words:['found'],to:'a'}]},a:{accept:false,edges:[{words:['ben','bell'],to:'e'}]},e:{accept:true,edges:[]}}};
test('count designated role positions, not incidental alias mentions',()=>{
 assert.deepEqual([...openingRoleMass(scene,2,'last',labels.aliases)],[['ben-id',2n],['carlos-id',2n]]);
 assert.deepEqual([...openingRoleMass(scene,3,'last',labels.aliases)],[['ben-id',2n],['carlos-id',2n],[null,2n]]);
 assert.deepEqual([...openingRoleMass(actor,3,'first',labels.aliases)],[['carlos-id',2n]]);
 assert.deepEqual(identifyOpening('character-first',['carlos','found','ben'],labels),{character:'carlos-id',setting:null});
 assert.deepEqual(identifyOpening('opening-0',['pond','watched','fish'],labels),{character:null,setting:'pond'});
});
test('exact opening coverage includes state-specific continuation mass and unreachable inventory roles',()=>{
 const tail={start:'r',nodes:{r:{accept:false,edges:[{words:['silver','golden'],to:'a'}]},a:{accept:false,edges:[{words:['bells'],to:'e'}]},e:{accept:true,edges:[]}}};
 const resource={sentences:[{id:'opening-0',graph:scene},{id:'character-first',graph:actor},{id:'pair',graph:tail}],stories:[{id:'story',states:[{accept:false,edges:[{grammar:'opening-0',to:1,maxWords:3},{grammar:'character-first',to:2,maxWords:3}]},{accept:false,edges:[{grammar:'pair',to:2,maxWords:2}]},{accept:true,edges:[{grammar:'pair',to:2,maxWords:2}]}]}]};
 const total=counts(resource,9),q=universeOpeningReceipt(resource,total,[2,3,4,5,7],labels);
 assert.equal(q.finalModelEligible,false);
 assert.deepEqual(q.inventoryGaps,['Review pending']);
 assert.deepEqual(q.widths[0].characters,{'ben-id':'2','carlos-id':'0','snail-id':'0'});
 const w4=q.widths.find(r=>r.words===4),w5=q.widths.find(r=>r.words===5);
 assert.equal(w4.total,'12');assert.deepEqual(w4.characters,{'ben-id':'8','carlos-id':'4','snail-id':'0'});
 assert.equal(w5.total,'16');assert.deepEqual(w5.characters,{'ben-id':'4','carlos-id':'8','snail-id':'0'});
 assert.equal(w5.unknownCharacter,'4');assert.equal(w5.unassignedSetting,'4');
 assert.deepEqual(w5.missingSettings,['moon']);assert.deepEqual(w5.missingCharacters,['snail-id']);
 const wrong=[...total];wrong[5]++;
 assert.throws(()=>universeOpeningReceipt(resource,wrong,[5],labels));
});
test('source mappings cannot silently introduce unknown characters or settings',()=>{
 assert.throws(()=>openingLabels(inventory,{aliases:{unknown:'stranger'}},{groups:[]}));
 assert.throws(()=>openingLabels(inventory,{aliases:{'ben-id':'ben'}},{groups:[{setting:'unknown'}]}));
 assert.deepEqual(identifyOpening('unclassified',['ben','danced'],labels),{character:null,setting:null});
});
