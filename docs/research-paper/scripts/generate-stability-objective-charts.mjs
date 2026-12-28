import assert from 'node:assert/strict';
import {readFileSync,writeFileSync} from 'node:fs';
function figures(d){
 const t=(x,y,v,z=16,b=false)=>`<text x="${x}" y="${y}" font-size="${z}" ${b?'font-weight="700"':''}>${v}</text>`;
 const start=(h,title)=>`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1000 ${h}" role="img" aria-label="${title}"><title>${title}</title><rect width="1000" height="${h}" fill="white"/><g font-family="Arial,Helvetica,sans-serif" fill="#172735">`,end="</g></svg>\n";
 let s=start(425,"Incumbent retention masks worse novel-genome stability")+t(24,34,"A better overall mean can conceal worse descendants",24,true)+t(24,60,"Held-out normalized token edit distance (%); four equal-weight seeds",16);
 const headers=["All: quality","All: + stability","Novel: quality","Novel: + stability"];
 headers.forEach((v,i)=>s+=t(240+185*i,102,v,14,true));
 for(const [i,p] of d.policies.entries())for(const [j,w] of p.widths.entries()){
 const y=125+i*110+j*47;s+=t(24,y+20,p.id+" · "+w.bits,15,j===0);
 for(const [k,v] of [...w.all,...w.novel].entries()){const x=240+k*185;s+=`<rect x="${x}" y="${y}" width="112" height="25" fill="#eee"/><rect x="${x}" y="${y}" width="${112*v}" height="25" fill="${k%2?'#325b70':'#92aab6'}"/>`+t(x+118,y+19,(100*v).toFixed(1),14,true);}
 }
 s+=t(24,369,"Semantic: novel slots fall from 5 to 4; novel distance rises about 9.8 percentage points.",16,true)+t(24,397,"All 768 distinct novel observations change. Lower distance does not mean compatibility.",15)+end;
 let q=start(320,"Seven of eight final fronts are unchanged")+t(24,34,"Adding stability rarely changes the retained front",24,true)+t(24,60,"Matched seed pairs; filled cells indicate final front-set divergence",16);
 for(let i=0;i<4;i++)q+=t(325+i*150,104,"Seed "+(i+1),16,true);
 for(const [i,p] of d.policies.entries()){const y=124+i*65;q+=t(24,y+26,p.id,17,true);for(let j=0;j<4;j++){const change=p.firstDivergence[j]!==null;q+=`<rect x="${305+j*150}" y="${y}" width="135" height="43" fill="${change?'#f0e2d5':'#e8edf0'}"/>`+t(321+j*150,y+26,change?'Gen '+p.firstDivergence[j]:'Same',16,true);}}
 q+=t(24,285,"Only semantic seed 4 changes: a novel slot is replaced by the incumbent.",16,true)+end;
 return {"glimmerfable-stability-objective-retention.svg":s,"glimmerfable-stability-objective-fronts.svg":q};
}
const root=new URL('../',import.meta.url),d=JSON.parse(readFileSync(new URL('stability-fitness-results-v1.json',root),'utf8'));
for(const [name,svg] of Object.entries(figures(d))){const p=new URL('figures/'+name,root);if(process.argv.includes('--check'))assert.equal(readFileSync(p,'utf8'),svg);else writeFileSync(p,svg);}
