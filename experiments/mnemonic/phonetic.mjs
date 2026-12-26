// BFM0 synthetic/public research only. Frozen projection, no runtime model.
// North American dictionary evidence is NOT British speech qualification.
import { readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { graphDefinition } from './conditional-profiles.mjs';
import { compileCountedGrammar } from './counted-grammar.mjs';
import { makeAlternatingPack } from './alternating.mjs';
const manifest=JSON.parse(readFileSync(new URL('./phonetic-v0.json',import.meta.url),'utf8'));
export const PHONETIC_PACK_IDS=Object.freeze(["absurd-clear-en-gb","diligent-clear-en-gb","absurd-two-syllable-en-gb","diligent-two-syllable-en-gb","alternating-clear-en-gb"]);
export function sourceVocabulary(){
  return [...new Set(Object.values(graphDefinition('balanced-conditional-en-gb').nodes).flatMap(n=>n.edges.flatMap(e=>e.words)))].sort();
}
export function auditManifest(){
  const words=sourceVocabulary(),hash=createHash('sha256').update(words.join('\n')+'\n','ascii').digest('hex');
  if(words.length!==manifest.sourceCount||hash!==manifest.sourceSha256)throw Error('Frozen pronunciation source vocabulary changed');
  const all=new Set(words);
  for(const k of ['missing','nearExcluded','shortExcluded']){
    if(new Set(manifest[k]).size!==manifest[k].length||manifest[k].some(w=>!all.has(w)))throw Error('Invalid pronunciation manifest '+k);
  }
  if(manifest.protectedWords.some(w=>manifest.missing.includes(w)||manifest.nearExcluded.includes(w)||manifest.shortExcluded.includes(w)))throw Error('Required grammar word removed');
  if(manifest.missing.some(w=>!manifest.shortExcluded.includes(w)||manifest.nearExcluded.includes(w)))throw Error('Inconsistent pronunciation exclusion');
  return JSON.parse(JSON.stringify(manifest));
}
auditManifest();
export function filterGraph(spec,excluded){
  const reject=new Set(excluded),live=new Map(),nodes=Object.create(null);
  function visit(id){
    if(live.has(id))return live.get(id);
    const n=spec.nodes[id],edges=[];
    for(const e of n.edges){
      const keep=e.words.filter(w=>!reject.has(w));
      if(keep.length&&visit(e.to))edges.push({words:keep,to:e.to});
    }
    const alive=n.accept||edges.length>0;
    live.set(id,alive);
    if(alive)nodes[id]={accept:n.accept,edges};
    return alive;
  }
  if(!visit(spec.start))throw Error("No accepted sentence after filtering");
  const reachable=new Set();
  function walk(id){if(reachable.has(id))return;reachable.add(id);for(const e of nodes[id].edges)walk(e.to);}
  walk(spec.start);
  for(const id of Object.keys(nodes))if(!reachable.has(id))delete nodes[id];
  return {start:spec.start,nodes};
}

export function pronunciationGraph(style,mode){
  if(!["absurd","diligent"].includes(style)||!["clear","two-syllable"].includes(mode))throw Error("Unknown pronunciation profile");
  const excluded=mode==="clear"?[...manifest.missing,...manifest.nearExcluded]:manifest.shortExcluded;
  return filterGraph(graphDefinition(style+"-conditional-en-gb"),excluded);
}

export function getPronunciationPack(id){
  if(id==="alternating-clear-en-gb")return makeAlternatingPack(id,pronunciationGraph("absurd","clear"),pronunciationGraph("diligent","clear"));
  const match=/^(absurd|diligent)-(clear|two-syllable)-en-gb$/.exec(id);
  if(!match)throw Error("Unknown pronunciation pack");
  return compileCountedGrammar(id,pronunciationGraph(match[1],match[2]));
}
