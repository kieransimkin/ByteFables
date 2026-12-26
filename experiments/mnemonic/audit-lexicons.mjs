// Local offline audit/training seed export. Contains only public dictionary entries.
import { readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { lexicalAnnotations } from './conditional-profiles.mjs';
const annotations=lexicalAnnotations();
const tags=new Map(annotations.map(a=>[a.role+':'+a.word,a.tags]));
const output=[],summary=[];
for(const [role,count] of [['nouns',16396],['adjectives',10569],['verbs',3554]]){
 const path=new URL('../../src/grammar/wordlists/large-v1/'+role+'.en-gb.txt',import.meta.url);
 const file=readFileSync(path),words=file.toString('utf8').trimEnd().split(/\r?\n/);
 if(words.length!==count||new Set(words).size!==count)throw Error('Unexpected legacy lexicon');
 let tagged=0;
 for(let index=0;index<words.length;index++){
   const word=words[index],labels=tags.get(role+':'+word)??[];
   if(labels.length)tagged++;
   output.push({source:'large-v1/en-GB',index,role,word,tags:labels,status:labels.length?'pilot-tagged':'unclassified'});
 }
 summary.push({role,total:count,tagged,unclassified:count-tagged,sha256:createHash('sha256').update(file).digest('hex')});
}
if(process.argv.includes('--jsonl')){
 for(const row of output)console.log(JSON.stringify(row));
 const existing=new Set(output.map(r=>r.role+':'+r.word));
 for(const a of annotations)if(!existing.has(a.role+':'+a.word))console.log(JSON.stringify({...a,source:'conditional-pilot',status:'pilot-tagged'}));
}else console.log(JSON.stringify({summary,seedAnnotations:annotations.length},null,2));
