// Construct a distinct experimental genome, never modify the frozen reference.
import assert from 'node:assert/strict';
import {canonicalJSON} from './functional-ir.mjs';
import {makeMixedDistinctProgram} from './functional-founders.mjs';
export const options=Object.freeze({wordSchedule:Object.freeze([23,24,163,168]),shortWords:2,longWords:3,multiplier:1});
export function makeSuffixCandidate(reference){
 assert.equal(canonicalJSON(reference.program),canonicalJSON(makeMixedDistinctProgram({...options,placement:'prefix'})),'Unexpected reference construction');
 return {...structuredClone(reference),program:makeMixedDistinctProgram({...options,placement:'suffix'})};
}
