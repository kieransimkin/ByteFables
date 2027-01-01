// A prepositional scene prefix followed by an existing screened event language.
import assert from 'node:assert/strict';
import {compileCountedGrammar} from './counted-grammar.mjs';
export const SCENE_MARKERS=Object.freeze(['above','behind','beside','inside','near','outside','under']);
export function sceneMarkers(allowed,scores,syllables,floor,reserved){
 return SCENE_MARKERS.filter(w=>allowed.has(w)&&scores.has(w)&&scores.get(w)>=floor&&syllables.has(w)&&!reserved.has(w));
}
// The prefix is exactly three words. Each projected adjective/plural-noun
// pair is already syllable-bounded and grounded. The event graph is copied
// once, not once per prefix choice. Its maximum width must be <=18.
export function sceneEventGraph(markers,projection,event,maxWords=21){
 assert.ok(Number.isInteger(maxWords)&&maxWords>=5&&maxWords<=21);
 assert.ok(markers.length&&new Set(markers).size===markers.length);
 const eventRows=compileCountedGrammar('scene-event-base',event).rows;
 assert.ok(eventRows.every(r=>r.words+3<=maxWords));
 const markerSet=new Set(markers),buckets=new Map();
 assert.ok(Object.values(event.nodes).every(n=>n.edges.every(e=>e.words.every(w=>!markerSet.has(w)))),'Scene marker overlaps an event token');
 let P=0n;
 for(const [root,row] of projection.languages){
  if(!row.anchored)continue;
  assert.ok(!markerSet.has(root));
  const sig=row.anchored;
  if(!buckets.has(sig)){
   const heads=JSON.parse(sig);
   assert.ok(heads.length&&new Set(heads).size===heads.length&&heads.every(w=>!markerSet.has(w)));
   buckets.set(sig,{heads,roots:[]});
  }
  const bucket=buckets.get(sig);bucket.roots.push(root);P+=BigInt(bucket.heads.length);
 }
 assert.equal(P,projection.A);
 if(!P)return {graph:null,reason:'no-grounded-scene-prefixes',prefixMass:'0'};
 if(buckets.size>256)return {graph:null,reason:'scene-prefix-edge-budget',prefixMass:String(P)};
 const nodes={r:{accept:false,edges:[{words:[...markers],to:'prefix'}]},prefix:{accept:false,edges:[]}};
 for(const [i,[,b]] of [...buckets.entries()].sort((a,b)=>a[0]<b[0]?-1:a[0]>b[0]?1:0).entries()){
  if(b.heads.length>65536||b.roots.length>65536)return {graph:null,reason:'scene-prefix-token-budget',prefixMass:String(P)};
  const to='p'+i;nodes.prefix.edges.push({words:b.roots.sort(),to});
  nodes[to]={accept:false,edges:[{words:b.heads,to:'e-'+event.start}]};
 }
 for(const [id,n] of Object.entries(event.nodes))nodes['e-'+id]={accept:n.accept,edges:n.edges.map(e=>({words:e.words,to:'e-'+e.to}))};
 if(Object.keys(nodes).length>1024)return {graph:null,reason:'scene-graph-budget',prefixMass:String(P)};
 const graph={start:'r',nodes},rows=compileCountedGrammar('scene-event',graph).rows;
 assert.deepEqual(rows.map(r=>[r.words,r.capacity]),eventRows.map(r=>[r.words+3,r.capacity*P*BigInt(markers.length)]));
 return {graph,reason:null,prefixMass:String(P),prefixBuckets:buckets.size,radices:rows.map(r=>[r.words,String(r.capacity)])};
}
export function inspectSceneEvent(ws,markers,anchors){
 assert.ok(ws.length>=5&&markers.includes(ws[0]));
 assert.ok(ws.slice(1,3).some(w=>anchors.has(w)));
 return {prefix:ws.slice(0,3),event:ws.slice(3)};
}
