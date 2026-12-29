import assert from 'node:assert/strict';
import {readFileSync,writeFileSync} from 'node:fs';
const figure=d=>{
 const t=(x,y,v,z=15,b=false)=>`<text x="${x}" y="${y}" font-size="${z}"${b?' font-weight="700"':''}>${v}</text>`;
 let s=`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1050 790" role="img" aria-label="Coordinated exchange activation and paired semantic-score differences"><title>Coordinated mutation activates lexical edits, but native transfer is mixed</title><rect width="1050" height="790" fill="white"/><g font-family="Arial,Helvetica,sans-serif" fill="#172735">`+t(24,34,"Coordinated mutation activates lexical edits; native transfer remains mixed",23,true)+t(24,63,"32 qualified attempts · 4,096 observations · two byte-identical artifact replays");
 s+=t(24,104,"Observed common-rank changed text (% of 512 observations per arm and width)",17,true);
 const x=250,scale=85;
 for(const [i,r] of d.arms.entries()){const y=124+i*29,v=100*r.sharedHits/r.n;s+=t(24,y+14,`${r.strength} · ${r.arm} · ${r.width*8}-bit`,13)+`<rect x="${x}" y="${y}" width="${(v*scale).toFixed(3)}" height="18" fill="${r.arm==="random"?"#a36d2d":"#235f59"}"/>`+t(x+v*scale+8,y+14,`${v.toFixed(2)}% (${r.sharedHits})`,13,true);}
 s+=t(24,391,"Semantic minus random: paired mean semantic-score change (percentage points)",17,true);
 const zero=555,k=3250;
 s+=`<path d="M${zero} 420V632" stroke="#9eaab2"/>`;
 for(const [i,r] of d.pairs.entries()){const y=426+i*50;s+=t(24,y+20,`${r.strength} exchanges · ${r.width*8}-bit`,14,true);
 for(const [j,v0] of [r.nativeDifference,r.sharedDifference].entries()){const v=v0*100,xx=zero+v*k,yy=y+j*20;s+=`<rect x="${Math.min(zero,xx).toFixed(3)}" y="${yy}" width="${Math.abs(v*k).toFixed(3)}" height="16" fill="${j?"#235f59":"#a36d2d"}"/>`+t(v<0?xx-78:xx+7,yy+13,(v>=0?"+":"")+v.toFixed(4),13,true);}}
 s+=`<rect x="24" y="655" width="13" height="13" fill="#a36d2d"/>`+t(45,667,"Native encoding",14)+`<rect x="188" y="655" width="13" height="13" fill="#235f59"/>`+t(209,667,"Shared rank",14);
 s+=t(24,705,"234 shared-rank changes; 289 unchanged-text observations nevertheless have nonzero semantic deltas.",15,true)+t(24,729,"256 exchanges improve the shared-rank comparator at both widths, but not native encoding at both.",15)+t(24,757,"Source: coordinated-exchange-results-v1.json; runs 52635877598 and 52636492534. Descriptive, no promotion.",13);
 return s+"</g></svg>\n";
};
const root=new URL('../',import.meta.url),d=JSON.parse(readFileSync(new URL('coordinated-exchange-results-v1.json',root),'utf8')),p=new URL('figures/glimmerfable-coordinated-exchange-results.svg',root),svg=figure(d);
if(process.argv.includes('--check'))assert.equal(readFileSync(p,'utf8'),svg);else writeFileSync(p,svg);
