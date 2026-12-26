// Export the exact public vocabulary of founders + labelled examples.
import { readFileSync } from 'node:fs';
import { founderCatalogue } from './functional-founders.mjs';
import { validateLabels } from './quality-model.mjs';
import { validatePreferences } from './quality-preferences.mjs';
const labels=JSON.parse(readFileSync(process.argv[2]??new URL('./quality-labels-v0.json',import.meta.url),'utf8'));
validateLabels(labels);
const words=new Set();
const add=s=>{for(const w of s.toLowerCase().match(/[a-z]+/g)??[])words.add(w);};
for(const row of founderCatalogue()){
 const g=row.build();
 for(const s of g.resources.sentences)for(const node of Object.values(s.graph.nodes))for(const e of node.edges)for(const w of e.words)words.add(w);
}
for(const row of labels.rows)add(row.text);
if(process.argv[3]){
 const prefs=JSON.parse(readFileSync(process.argv[3],'utf8'));validatePreferences(prefs,labels);
 for(const row of prefs.rows){add(row.left);add(row.right);}
}
console.log([...words].sort().join('\n'));
