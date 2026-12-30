import assert from 'node:assert/strict';
import {readFileSync,writeFileSync} from 'node:fs';
const figure=d=>{
 const t=(x,y,s,z=14,b=false)=>`<text x="${x}" y="${y}" font-size="${z}"${b?' font-weight="700"':''}>${s}</text>`;
 let s=`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1000 835" role="img" aria-label="Pooled and within-pool fitness correlations differ substantially"><title>Fitness transfer across and within coordinated mutation pools</title><rect width="1000" height="835" fill="white"/><g font-family="Arial,Helvetica,sans-serif" fill="#172735">`+t(24,33,"Fitness transfer across and within coordinated mutation pools",23,true)+t(24,62,"All 64 qualified proposals · 128 fresh payloads · 8,192 candidate/payload pairs");
 const zero=590,scale=330;
 for(const v of [-1,-.5,0,.5,1])s+=`<path d="M${zero+v*scale} 111V700" stroke="${v===0?'#7f8d95':'#e2e7e9'}"/>`+t(zero+v*scale-10,101,String(v),12);
 let row=0;
 for(const k of [64,256])for(const w of [32,33]){
 const y=124+row*44;
 s+=t(24,y+13,`${k} swaps · ${w*8}-bit`,15,true);row++;
 const q=d.summary[`${k}:all`].byWidth[w];
 for(const [name,key] of [["Local","localToFreshNative"],["Native development","nativeDevelopmentToFreshNative"],["Shared development","sharedDevelopmentToFreshNative"]]){
 const yy=124+row*44-8;
 s+=t(44,yy+6,name,13);
 const a=q[key].pooled,b=q[key].withinPool,x=zero+a*scale,z=zero+b*scale;
 s+=`<path d="M${x.toFixed(2)} ${yy}H${z.toFixed(2)}" stroke="#a3adb2" stroke-width="2"/><circle cx="${x.toFixed(2)}" cy="${yy}" r="5.5" fill="#235f59"/><rect x="${(z-4.5).toFixed(2)}" y="${yy-4.5}" width="9" height="9" fill="#a36d2d"/>`;
 row++;
 }
 }
 // 16 rows; last y=776. Extend figure and footer dynamically.
 s=s.replace('0 0 1000 835','0 0 1000 925').replace('height="835"','height="925"').replaceAll('V700','V794');
 s+=`<circle cx="31" cy="817" r="5.5" fill="#235f59"/>`+t(45,822,"Pooled Pearson r")+`<rect x="225" y="812" width="9" height="9" fill="#a36d2d"/>`+t(243,822,"Within-pool centered Pearson r");
 s+=t(24,853,"32 candidates per strength; each association uses both fresh panels averaged per width.",14)+t(24,877,"Strong pooled story correlations at 256 swaps do not consistently transfer within a pool.",15,true)+t(24,901,"Source: coordinated-full-pool-transfer-results-v1.json; run 52643764187. Descriptive, no promotion.",13);
 return s+"</g></svg>\n";
};
const root=new URL('../',import.meta.url),d=JSON.parse(readFileSync(new URL('coordinated-full-pool-transfer-results-v1.json',root),'utf8')),p=new URL('figures/glimmerfable-coordinated-full-pool-results.svg',root),svg=figure(d);
if(process.argv.includes('--check'))assert.equal(readFileSync(p,'utf8'),svg);else writeFileSync(p,svg);
