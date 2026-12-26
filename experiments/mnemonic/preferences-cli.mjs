// Generate blinded tasks or collect choices locally with readline.
import { readFileSync,writeFileSync,existsSync } from 'node:fs';
import { createInterface } from 'node:readline/promises';
import { stdin,stdout } from 'node:process';
import { trainQuality } from './quality-model.mjs';
import { trainPreferences } from './quality-preferences.mjs';
import { createPreferenceTasks } from './preference-tasks.mjs';
import { atomicWriteJSON } from './evolution-checkpoint.mjs';
const [action,path,...args]=process.argv.slice(2);
const labels=JSON.parse(readFileSync(new URL('./quality-labels-v0.json',import.meta.url),'utf8'));
if(action==='generate'){
 if(!path)throw Error('Usage: preferences-cli.mjs generate tasks.json [criterion] [count] [seed] [existing.json]');
 const existing=args[3]?JSON.parse(readFileSync(args[3],'utf8')):null;
 const training=existing?trainPreferences(labels,existing):trainQuality(labels);
 const tasks=createPreferenceTasks(training.model,{labels,existing,criterion:args[0]??'cool',count:Number(args[1]??24),seed:Number(args[2]??123)});
 writeFileSync(path,JSON.stringify(tasks,null,2)+'\n',{flag:'wx'});
 console.log('Generated '+tasks.tasks.length+' blinded public comparison tasks.');
}else if(action==='label'){
 const output=args[0],source=args[1];
 if(!path||!output||typeof source!=='string'||!source.trim()||source==='derived-from-illustrative-ordinal-ratings')throw Error('Usage: preferences-cli.mjs label tasks.json votes.json rater-pseudonym');
 const tasks=JSON.parse(readFileSync(path,'utf8'));
 if(tasks.schema!=='BFL-preference-tasks/0'||!Array.isArray(tasks.tasks)||tasks.tasks.length>100)throw Error('Invalid task file');
 const dataset=existsSync(output)?JSON.parse(readFileSync(output,'utf8')):{schema:'BFL-preferences/0',rows:[]};
 if(dataset.schema!=='BFL-preferences/0'||!Array.isArray(dataset.rows))throw Error('Invalid output dataset');
 const done=new Set(dataset.rows.filter(r=>r.source===source).map(r=>r.group));
 const rl=createInterface({input:stdin,output:stdout});
 try{
  for(const t of tasks.tasks){
   if(done.has(t.group))continue;
   console.log('\nWhich is better for '+t.criterion+'?\nA: '+t.left+'\nB: '+t.right);
   let answer;
   do{answer=(await rl.question('[a] A, [b] B, [t] tie, [s] skip, [q] quit: ')).trim().toLowerCase();}while(!['a','b','t','s','q'].includes(answer));
   if(answer==='q')break;
   if(answer==='s')continue;
   dataset.rows.push({group:t.group,split:t.split,criterion:t.criterion,left:t.left,right:t.right,choice:{a:'left',b:'right',t:'tie'}[answer],source});
   // Save after every choice, so an interrupted session can be resumed.
   atomicWriteJSON(output,dataset);done.add(t.group);
  }
 }finally{rl.close();}
 console.log('Recorded '+dataset.rows.length+' comparisons in '+output);
}else throw Error('Usage: preferences-cli.mjs generate|label ...');
