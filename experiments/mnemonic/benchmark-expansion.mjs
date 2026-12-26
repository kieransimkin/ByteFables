import { evaluateExpansionFile } from './evaluate-expansion.mjs';
if(process.argv.length!==3)throw Error('Usage: node benchmark-expansion.mjs plural-proposals.jsonl');
console.log(JSON.stringify(evaluateExpansionFile(process.argv[2]),null,2));
