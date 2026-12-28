import {readFileSync,writeFileSync} from 'node:fs';
import assert from 'node:assert/strict';
function figures(d){
 const start=(h,title,desc)=>`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1000 ${h}" width="1000" height="${h}" role="img" aria-labelledby="t d"><title id="t">${title}</title><desc id="d">${desc}</desc><rect width="1000" height="${h}" fill="white"/><g font-family="Arial,Helvetica,sans-serif" fill="#172735">`,t=(x,y,s,z=16,b=false,a="")=>`<text x="${x}" y="${y}" font-size="${z}" ${b?'font-weight="700"':''} ${a}>${s}</text>`,end="</g></svg>\n";
 const ps=d.runs[0].arms.map(a=>a.policy);
 let bars=start(350,"Weighted pruning restores exploration","All three policies have twelve pruning attempts. Random and weighted each target twelve types with no duplicate attempts; maximum-partner targets one type and five attempts duplicate.");
 bars+=t(24,35,"Weighted pruning restores search diversity",24,true)+t(24,60,"Four matched seeds, 12 pruning attempts per policy; rotations excluded",16);
 bars+=t(270,90,"Qualified / duplicate / rejected proposals",16,true)+t(780,90,"Distinct words",16,true);
 for(const [i,p] of ps.entries()){const a=d.runs.flatMap(r=>r.arms[i].pruning),y=110+i*67;bars+=t(24,y+23,p,17,true);let x=270;for(const [j,status] of ["qualified","duplicate","rejected"].entries()){const n=a.filter(v=>v.status===status).length,w=40*n;if(w){bars+=`<rect x="${x}" y="${y}" width="${w}" height="32" fill="${["#325b70","#a7bec9","#ddd1bf"][j]}" stroke="white"/>`+t(x+w/2,y+22,n,16,true,`text-anchor="middle" fill="${j?"#172735":"white"}"`);x+=w;}}bars+=t(780,y+23,new Set(a.map(v=>v.word)).size+" / 12",18,true);}
 bars+=t(24,325,"Dark = qualified; light blue = duplicate; beige = rejected (zero for all).",15)+t(24,343,"Proposal counts are not independent fitness or human-memory outcomes.",14)+end;
 const means=ps.map((_,i)=>[0,1].map(w=>[0,1,2,3].map(k=>d.runs.reduce((s,r)=>s+r.arms[i].finalists.reduce((a,f)=>a+f.delta[w][k],0)/r.arms[i].finalists.length,0)/d.runs.length)));
 let mat=start(335,"Mean paired proxy differences relative to frozen Compact23","All three strategies and both payload widths. Positive changes in homophone exposure are unfavorable.");
 mat+=t(24,35,"Weighted pruning: mixed fitness changes",24,true)+t(24,60,"Equal-weight seed means, percentage points versus frozen NubFable Compact23",16);
 for(const [k,name] of ["Coherence","Recall distinctiveness","Semantic distinctiveness","Homophone exposure"].entries()){let x=235+k*185;mat+=t(x+86,93,name,14,true,'text-anchor="middle"')+t(x+43,114,"256",13,false,'text-anchor="middle"')+t(x+129,114,"264",13,false,'text-anchor="middle"');}
 for(const [i,m] of means.entries()){const y=126+i*53;mat+=t(24,y+27,ps[i],16,true);for(let k=0;k<4;k++)for(let w=0;w<2;w++){const v=m[w][k],x=235+k*185+w*86,a=Math.abs(v).toFixed(2);mat+=`<rect x="${x}" y="${y}" width="86" height="46" fill="${a==='0.00'?'#eee':(k===3?-v:v)>0?'#d5e5e9':'#f0e2d5'}" stroke="white"/>`+t(x+43,y+29,a==='0.00'?a:(v<0?'−':'+')+a,16,true,'text-anchor="middle"');}}
 mat+=t(24,308,"32 held-out stories per width per seed; lower homophone exposure is favorable.",15)+t(24,328,"Four seeds; mixed proxy changes, not human recall or a promotion decision.",15)+end;
 return {"glimmerfable-weighted-diversity.svg":bars,"glimmerfable-weighted-deltas.svg":mat};
}
const root=new URL('../',import.meta.url),d=JSON.parse(readFileSync(new URL('weighted-pruning-results-v1.json',root),'utf8'));
for(const [name,svg] of Object.entries(figures(d))){const p=new URL('figures/'+name,root);if(process.argv.includes('--check'))assert.equal(readFileSync(p,'utf8'),svg);else writeFileSync(p,svg);}
