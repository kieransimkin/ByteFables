import assert from 'node:assert/strict';
import {readFileSync,writeFileSync} from 'node:fs';
const figure=d=>{
const t=(x,y,v,z=14,b=false)=>`<text x="${x}" y="${y}" font-size="${z}"${b?' font-weight="700"':''}>${v}</text>`;
let s=`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1000 590" role="img" aria-label="Full pool semantic fitness transfer and agreement"><title>Full pool semantic fitness transfer and agreement</title><rect width="1000" height="590" fill="white"/><g font-family="Arial,Helvetica,sans-serif" fill="#172735">`+t(24,35,"Full-pool fitness scores have little predictive agreement",23,true)+t(24,64,"Pearson r; all 127 locked candidates; 16,256 candidate-story observations",15);
const metrics=[["Local vs fresh","localFreshCorrelation"],["Pooled development vs fresh","pooledDevelopmentFreshCorrelation"],["Worst development vs fresh","worstDevelopmentFreshCorrelation"],["Within-seed development vs fresh","withinSeedDevelopmentFreshCorrelation"],["Fresh A vs B","freshPanelCorrelation"]];
s+=t(414,94,"−1",13)+t(655,94,"0",13)+t(895,94,"+1",13)+`<path d="M660 103V370" stroke="#80909c" stroke-width="1"/>`;
for(const [i,[label,key]] of metrics.entries()){
 const y=111+i*49;s+=t(24,y+18,label,15,true);
 for(const [j,w] of [32,33].entries()){const x=d.groups.all[w][key],left=Math.min(660,660+240*x),len=Math.abs(240*x),yy=y+j*19;s+=`<rect x="${left.toFixed(3)}" y="${yy}" width="${len.toFixed(3)}" height="13" fill="${j?'#a36d2d':'#235f59'}"/>`+t(x<0?left-55:660+len+5,yy+11,x.toFixed(3),12,true);}
}
s+=`<rect x="420" y="378" width="15" height="10" fill="#235f59"/>`+t(441,388,"256-bit",14)+`<rect x="550" y="378" width="15" height="10" fill="#a36d2d"/>`+t(571,388,"264-bit",14);
const n=d.counts.allFourFreshPositive,N=d.counts.candidates;
s+=t(24,422,"All four fresh strata positive",16,true)+`<rect x="24" y="436" width="320" height="22" fill="#a3adb7"/><rect x="24" y="436" width="${(320*n/N).toFixed(4)}" height="22" fill="#235f59"/>`+t(359,453,`${n}/${N} positive; ${N-n}/${N} other outcomes`,15,true);
s+=t(24,485,"14 positive across all four development strata; none positive across all four fresh strata.",15)+t(24,510,"Fresh-panel sign agreement: 46/127 (256-bit), 61/127 (264-bit).",15)+t(24,535,"Common synthetic fixtures; descriptive correlations, not independent population estimates.",14)+t(24,559,"Source: full-pool-transfer-results-v1.json; run 52483979069.",14);
return s+"</g></svg>\n";
};
const root=new URL('../',import.meta.url),d=JSON.parse(readFileSync(new URL('full-pool-transfer-results-v1.json',root),'utf8')),p=new URL('figures/glimmerfable-full-pool-transfer.svg',root),svg=figure(d);
if(process.argv.includes('--check'))assert.equal(readFileSync(p,'utf8'),svg);else writeFileSync(p,svg);
