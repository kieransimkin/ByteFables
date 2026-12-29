import assert from 'node:assert/strict';
import {readFileSync,writeFileSync} from 'node:fs';
function figure(d){
 const t=(x,y,v,z=15,b=false)=>`<text x="${x}" y="${y}" font-size="${z}"${b?' font-weight="700"':''}>${v}</text>`;
 let s=`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 960 420" role="img" aria-label="Native story selection development and holdout changes"><title>Native story selection development and holdout changes</title><rect width="960" height="420" fill="white"/><g font-family="Arial,Helvetica,sans-serif" fill="#172735">`+t(24,35,"Story selection gains shrink on untouched fixtures",24,true)+t(24,64,"Mean semantic-distinctiveness changes (percentage points); 8 matched seeds",16);
 const xs=[308,470,632,794];
 for(const [i,label] of ["256-bit dev.","256-bit holdout","264-bit dev.","264-bit holdout"].entries())s+=t(xs[i],104,label,14,true);
 for(const [i,a] of d.arms.entries()){
  const y=143+i*66; s+=t(24,y+22,a,17,true);
  const vals=[d.development[i][0],d.qualityDelta[i][0][2],d.development[i][1],d.qualityDelta[i][1][2]];
  for(const [j,v] of vals.entries())s+=t(xs[j],y+22,(v>=0?"+":"")+(100*v).toFixed(3),20,true);
 }
 return s+t(24,365,"All 128 slots and 24 arm opportunities qualify; 22 distinct holdout assessments.",15,true)+t(24,392,"Development selection is not evidence of generalisation or human memorability.",15)+"</g></svg>\n";
}
const root=new URL('../',import.meta.url),d=JSON.parse(readFileSync(new URL('story-selection-results-v1.json',root),'utf8')),p=new URL('figures/glimmerfable-story-selection.svg',root),svg=figure(d);
if(process.argv.includes('--check'))assert.equal(readFileSync(p,'utf8'),svg);else writeFileSync(p,svg);
