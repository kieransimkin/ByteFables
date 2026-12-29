import assert from 'node:assert/strict';
import {readFileSync,writeFileSync} from 'node:fs';
const figure=d=>{
 const t=(x,y,v,z=15,b=false)=>`<text x="${x}" y="${y}" font-size="${z}"${b?' font-weight="700"':''}>${v}</text>`;
 let s=`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1000 505" role="img" aria-label="Exact planned full-language exposures for the top eight edge pairs by strength"><title>Coordinated exchange exposure planning</title><rect width="1000" height="505" fill="white"/><g font-family="Arial,Helvetica,sans-serif" fill="#172735">`+t(24,34,"Coordinated exchange exposure planning",24,true)+t(24,63,"Pinned reference grammar and embeddings; no native assessment outcome yet");
 const x=245,scale=24;
 for(const v of [0,5,10,15,20,25]){const xx=x+v*scale;s+=`<path d="M${xx} 106V402" stroke="#d8e0e3"/>`+t(xx-5,99,v+'%',12);}
 for(const [i,k] of ["64","256"].entries()){
 const q=d.strengths[k],y=126+i*145;s+=t(24,y,k+' exchanges',17,true)+t(24,y+25,q.eligiblePairs+' eligible pairs',14);
 for(const [j,w] of [256,264].entries()){
 const vals=q.topEight.map(r=>r.fullRankExposure[j]*100),lo=Math.min(...vals),hi=Math.max(...vals),yy=y+10+j*49;
 s+=t(156,yy+15,w+'-bit',14,true)+`<path d="M${(x+lo*scale).toFixed(3)} ${yy+10}H${(x+hi*scale).toFixed(3)}" stroke="${j?'#a36d2d':'#235f59'}" stroke-width="10" stroke-linecap="round"/>`;
 for(const v of vals)s+=`<circle cx="${(x+v*scale).toFixed(3)}" cy="${yy+10}" r="4.5" fill="white" stroke="${j?'#a36d2d':'#235f59'}" stroke-width="2"/>`;
 s+=t(x+hi*scale+10,yy+15,hi.toFixed(2)+'%',13,true);
 }
 }
 s+=t(24,436,"1,373 compatible base pairs; both fixed strengths feasible.",16,true)+t(24,460,"Dots: all eight eligible top-ranked pairs (ties overlap). Range = exact uniform full-language exposure.",14)+t(24,483,"Source: coordinated-exchange-planning-v1.json. Not native exposure or semantic improvement.",13);
 return s+"</g></svg>\n";
};
const root=new URL('../',import.meta.url),d=JSON.parse(readFileSync(new URL('coordinated-exchange-planning-v1.json',root),'utf8')),p=new URL('figures/glimmerfable-coordinated-exchange-planning.svg',root),svg=figure(d);
if(process.argv.includes('--check'))assert.equal(readFileSync(p,'utf8'),svg);else writeFileSync(p,svg);
