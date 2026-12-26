// Local-only training and inference on public lexical research data.
import { readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { lexicalAnnotations } from './conditional-profiles.mjs';
import { fitClassifier, evaluateClassifier, proposeEntries } from './lexical-classifier.mjs';
const rows=lexicalAnnotations(),model=fitClassifier(rows);
const provenance=[],summary=[];
for(const [role,count] of [['nouns',16396],['adjectives',10569],['verbs',3554]]){
 const file=readFileSync(new URL('../../src/grammar/wordlists/large-v1/'+role+'.en-gb.txt',import.meta.url));
 const words=file.toString('utf8').trimEnd().split(/\r?\n/);
 if(words.length!==count||new Set(words).size!==count)throw Error('Unexpected legacy dictionary');
 provenance.push({role,sha256:createHash('sha256').update(file).digest('hex')});
 const proposals=proposeEntries(rows,role,words,model);
 if(process.argv.includes('--jsonl'))for(const p of proposals)console.log(JSON.stringify(p));
 else summary.push({role,total:count,seed:proposals.filter(p=>p.status==='seed').length,familyProposals:proposals.filter(p=>p.familySeedMatches?.length).length,review:proposals.filter(p=>p.status==='needs-review').length});
}
if(!process.argv.includes('--jsonl'))console.log(JSON.stringify({model:'char-ngram-multinomial-nb-v0',seedSha256:createHash('sha256').update(JSON.stringify(rows)).digest('hex'),provenance,evaluation:evaluateClassifier(rows),summary},null,2));
