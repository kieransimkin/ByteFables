import assert from 'node:assert/strict';
import {readFileSync,writeFileSync} from 'node:fs';
function figure(d){
 const t=(x,y,v,z=15,b=false)=>`<text x="${x}" y="${y}" font-size="${z}"${b?' font-weight="700"':''}>${v}</text>`;
 let s=`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 960 385" role="img" aria-label="Semantic exchange local gain and held-out quality"><title>Semantic exchange local gain and held-out quality</title><rect width="960" height="385" fill="white"/><g font-family="Arial,Helvetica,sans-serif" fill="#172735">`+t(24,35,"Local semantic gains barely transfer to whole-story quality",24,true)+t(24,64,"Mean changes in percentage points, 16 matched seeds per arm",16)+t(380,103,"Random exchange",16,true)+t(665,103,"Semantic exchange",16,true);
 const rows=[["Local sampled risk reduction",d.meanSampledGain],["256-bit held-out semantic score",d.qualityDelta.map(m=>m[0][2])],["264-bit held-out semantic score",d.qualityDelta.map(m=>m[1][2])]];
 for(const [i,[label,vals]] of rows.entries()){
  const y=131+i*65;s+=t(24,y+20,label,16,true);
  for(const [j,v] of vals.entries()){
   const x=380+j*285;
   s+=t(x,y+20,(v>=0?"+":"")+(v*100).toFixed(3)+" pp",20,true);
  }
 }
 return s+t(24,343,"Local scores select proposals; held-out stories independently assess transfer.",15,true)+t(24,368,"All 32 opportunities qualify; all distinct assessed encodings change.",15)+"</g></svg>\n";
}
const root=new URL('../',import.meta.url),d=JSON.parse(readFileSync(new URL('semantic-exchange-results-v1.json',root),'utf8')),p=new URL('figures/glimmerfable-semantic-exchange.svg',root),svg=figure(d);
if(process.argv.includes('--check'))assert.equal(readFileSync(p,'utf8'),svg);else writeFileSync(p,svg);
