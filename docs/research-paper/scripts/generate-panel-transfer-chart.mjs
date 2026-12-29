import assert from 'node:assert/strict';
import {readFileSync,writeFileSync} from 'node:fs';
const figure=d=>{
 const t=(x,y,v,z=14,b=false)=>`<text x="${x}" y="${y}" font-size="${z}"${b?' font-weight="700"':''}>${v}</text>`;
 let s=`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1000 520" role="img" aria-label="Development and holdout correlation diagnostic"><title>Development and holdout correlation diagnostic</title><rect width="1000" height="520" fill="white"/><g font-family="Arial,Helvetica,sans-serif" fill="#172735">`+t(24,34,"Development scores fail to transfer consistently",23,true)+t(24,62,"Pearson r; full development pool n=127, selected non-reference holdout subset n=19",15);
 const metrics=[["Panel A vs B","full","panelCorrelation"],["Local vs pooled development","full","localPooledCorrelation"],["Pooled development vs holdout","selected","pooledHoldoutCorrelation"],["Local vs holdout","selected","localHoldoutCorrelation"],["Within-seed development vs holdout","selected","withinSeedPooledHoldoutCorrelation"]];
 s+=t(424,94,"−1",13)+t(655,94,"0",13)+t(895,94,"+1",13)+`<path d="M660 103V380" stroke="#80909c" stroke-width="1"/>`;
 s+=`<rect x="420" y="400" width="15" height="10" fill="#235f59"/>`+t(441,410,"256-bit",14)+`<rect x="550" y="400" width="15" height="10" fill="#a36d2d"/>`+t(571,410,"264-bit",14);
 for(const [i,[label,group,key]] of metrics.entries()){
  const y=111+i*53;s+=t(24,y+18,label,15,true);
  for(const [j,w] of [32,33].entries()){const x=d.widths[w][group][key],left=Math.min(660,660+240*x),len=Math.abs(240*x),yy=y+j*20;
   s+=`<rect x="${left.toFixed(3)}" y="${yy}" width="${len.toFixed(3)}" height="13" fill="${j?'#a36d2d':'#235f59'}"/>`+t(x<0?left-49:660+len+5,yy+11,x.toFixed(3),12,true);
  }
 }
 s+=t(24,447,"Panel sign agreement: 53/127 (256-bit), 65/127 (264-bit).",15,true)+t(24,471,"5 assessed candidates positive in all four development strata; 0 positive at both holdout widths.",14)+t(24,495,"Post-hoc, selection-conditioned diagnostic; 108 candidates have no held-out observation.",14);
 return s+"</g></svg>\n";
};
const root=new URL('../',import.meta.url),d=JSON.parse(readFileSync(new URL('panel-transfer-diagnostic-v1.json',root),'utf8')),p=new URL('figures/glimmerfable-panel-transfer.svg',root),svg=figure(d);
if(process.argv.includes('--check'))assert.equal(readFileSync(p,'utf8'),svg);else writeFileSync(p,svg);
