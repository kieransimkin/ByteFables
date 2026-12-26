// Compare every historical founder's canonical genome against a pinned
// prior checkout, independently of new resource-parametric builders.
import {pathToFileURL} from 'node:url';
import {resolve} from 'node:path';
import {createHash} from 'node:crypto';
import {founderCatalogue} from './functional-founders.mjs';
import {canonicalJSON} from './functional-ir.mjs';
const root=process.argv[2];if(!root)throw Error('Expected pinned old checkout');
const old=await import(pathToFileURL(resolve(root,'experiments/mnemonic/functional-founders.mjs')).href);
const ids=rows=>Object.fromEntries(rows.map(r=>[r.id,createHash('sha256').update(canonicalJSON(r.build())).digest('hex')]));
const before=ids(old.founderCatalogue()),after=ids(founderCatalogue());
if(canonicalJSON(before)!==canonicalJSON(after))throw Error('Historical founder identity changed');
console.log(JSON.stringify({schema:'BFL-founder-parity/0',founders:Object.keys(before).length,identical:true},null,2));
