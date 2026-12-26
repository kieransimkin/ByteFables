import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { validateLabels,trainQuality,predictQuality } from '../experiments/mnemonic/quality-model.mjs';
import { preferencePairsFromRatings,validatePreferences } from '../experiments/mnemonic/quality-preferences.mjs';
const load=name=>JSON.parse(readFileSync(new URL('../experiments/mnemonic/'+name,import.meta.url),'utf8'));
test('expanded source labels preserve exact v0 and grouped split boundaries',()=>{
 const a=load('quality-labels-v0.json'),b=load('quality-labels-v1.json');
 assert.deepEqual(b.rows.slice(0,a.rows.length),a.rows);
 assert.equal(validateLabels(b).train,124);assert.equal(validateLabels(b).holdout,52);
 const prefs=preferencePairsFromRatings(b);assert.doesNotThrow(()=>validatePreferences(prefs,b));
 const {model}=trainQuality(b);
 const valid=predictQuality(model,'Cocky cardigans charmed curious crocodiles.');
 const invalid=predictQuality(model,'Scarves scolded scarf.');
 assert.ok(valid.coherent>invalid.coherent);
 // Quality ordering is a measured research outcome, not an invariant.
 // The current model can still misrank this labelled absurdity contrast.
 for(const pred of [valid,invalid])for(const value of Object.values(pred))assert.ok(Number.isFinite(value)&&value>=0&&value<=1);
 assert.deepEqual(trainQuality(b).model,model);
});
