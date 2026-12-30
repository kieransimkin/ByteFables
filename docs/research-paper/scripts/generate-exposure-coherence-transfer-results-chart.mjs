import assert from 'node:assert/strict';
import {readFileSync,writeFileSync} from 'node:fs';
const figure=d=>{
 const t=(x,y,s,z=14,b=false)=>`<text x="${x}" y="${y}" font-size="${z}"${b?' font-weight="700"':''}>${s}</text>`;
 let s=`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1000 660" role="img" aria-label="Coherence prefix correlations decline or reverse as sample size increases"><title>Coherence agreement across nested panel sizes</title><rect width="1000" height="660" fill="white"/><g font-family="Arial,Helvetica,sans-serif" fill="#172735">`+t(24,34,"Larger panels did not consistently improve coherence agreement",23,true)+t(24,62,"Within-seed Pearson r: fresh panel A prefix versus full fresh panel B (64 per width)");
 const x=n=>190+[8,16,32,64].indexOf(n)*220,y=v=>280-v*180;
 for(const v of [-1,-.5,0,.5,1])s+=`<path d="M125 ${y(v)}H910" stroke="${v===0?'#85949a':'#e2e8e9'}"/>`+t(76,y(v)+4,v.toFixed(1),13);
 for(const n of [8,16,32,64])s+=t(x(n)-8,484,String(n),14,true);
 s+=t(380,509,"Prefix observations per width",14);
 for(const [w,col,shape] of [[32,"#235f59","circle"],[33,"#a36d2d","square"]]){
  const vals=[8,16,32,64].map(n=>[x(n),y(d.summary.all.byWidth[w].prefixToPanelB[n].withinSeed)]);
  s+=`<polyline points="${vals.map(p=>p.map(v=>v.toFixed(2)).join(",")).join(" ")}" stroke="${col}" stroke-width="3" fill="none"${w===33?' stroke-dasharray="7 4"':''}/>`;
  for(const [j,[xx,yy]] of vals.entries()){
   s+=shape==="circle"?`<circle cx="${xx}" cy="${yy.toFixed(2)}" r="5" fill="${col}"/>`:`<rect x="${xx-5}" y="${(yy-5).toFixed(2)}" width="10" height="10" fill="${col}"/>`;
   s+=t(xx-20,yy+(w===32?-12:22),d.summary.all.byWidth[w].prefixToPanelB[[8,16,32,64][j]].withinSeed.toFixed(3),13);
  }
 }
 s+=`<circle cx="31" cy="540" r="5" fill="#235f59"/>`+t(44,545,"256-bit")+`<rect x="165" y="535" width="10" height="10" fill="#a36d2d"/>`+t(184,545,"264-bit");
 s+=t(24,580,"32 candidates across eight seed pools; 12 previously selected, 20 unselected.",15,true)+t(24,605,"Nested prefixes share a fixed comparison panel; not independent replications.",14)+t(24,632,"Source: exposure-coherence-transfer-results-v1.json; run 52666882304. Descriptive proxy agreement.",13);
 return s+"</g></svg>\n";
};
const root=new URL('../',import.meta.url),d=JSON.parse(readFileSync(new URL('exposure-coherence-transfer-results-v1.json',root),'utf8')),p=new URL('figures/glimmerfable-exposure-coherence-transfer-results.svg',root),svg=figure(d);
if(process.argv.includes('--check'))assert.equal(readFileSync(p,'utf8'),svg);else writeFileSync(p,svg);
