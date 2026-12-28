import {readFileSync,writeFileSync} from 'node:fs';
import assert from 'node:assert/strict';
function figures(d){
 const t=(x,y,v,z=16,b=false)=>`<text x="${x}" y="${y}" font-size="${z}" ${b?'font-weight="700"':''}>${v}</text>`;
 const start=(h,title,desc)=>`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1000 ${h}" width="1000" height="${h}" role="img" aria-labelledby="t d"><title id="t">${title}</title><desc id="d">${desc}</desc><rect width="1000" height="${h}" fill="white"/><g font-family="Arial,Helvetica,sans-serif" fill="#172735">`;
 const end="</g></svg>\n";
 const pass=(f,k)=>f[k].every(w=>w[2]>=-1e-12);
 let svg=start(350,"Semantic floor proposal and held-out outcomes","Eighteen constrained attempts rejected; two of five non-incumbent constrained slots meet the floor on holdout, versus two of six unconstrained.");
 svg+=t(24,35,"Selection floor: substantial rejection, limited transfer",24,true)+t(24,61,"Four matched seeds; 32 proposals per arm; non-incumbent slots only for transfer",16);
 svg+=t(24,99,"Policy",16,true)+t(270,99,"Qualified / rejected",16,true)+t(585,99,"Selected floor passes",16,true)+t(785,99,"Held-out floor passes",16,true);
 for(let i=0;i<2;i++){const a=d.runs.map(r=>r.arms[i]),f=a.flatMap(a=>a.finalists).filter(f=>f.id!==d.incumbent),q=a.reduce((s,a)=>s+a.qualified,0),r=a.reduce((s,a)=>s+a.floorRejected,0),y=120+i*85;svg+=t(24,y+26,i?"Semantic floor":"Unconstrained",18,true)+`<rect x="270" y="${y}" width="${280*q/32}" height="34" fill="#325b70"/><rect x="${270+280*q/32}" y="${y}" width="${280*r/32}" height="34" fill="#ddc5af"/>`+t(270,y+56,`${q} qualified / ${r} rejected`,15)+t(585,y+26,`${f.filter(v=>pass(v,"selection")).length} / ${f.length}`,22,true)+t(785,y+26,`${f.filter(v=>pass(v,"holdout")).length} / ${f.length}`,22,true);}
 svg+=t(24,315,"The incumbent is excluded from transfer denominators; all rejections were selection-floor rejections.",15)+t(24,337,"Finalist slots are dependent; this is not a human recall or promotion result.",15)+end;
 let mat=start(390,"Constrained minus unconstrained paired differences","Four seed pairs and their mean. Positive homophone exposure is unfavorable.");
 mat+=t(24,35,"Semantic floor: constrained minus unconstrained",24,true)+t(24,60,"Percentage-point differences in held-out proxies; equal-weight seed means",16);
 const names=["Coherence","Recall distinctiveness","Semantic distinctiveness","Homophone exposure"];
 const means=d.runs.map(r=>[0,1].map(w=>[0,1,2,3].map(k=>{const m=a=>a.finalists.reduce((s,f)=>s+f.holdout[w][k],0)/a.finalists.length;return 100*(m(r.arms[1])-m(r.arms[0]));})));
 const avg=[0,1].map(w=>[0,1,2,3].map(k=>means.reduce((s,v)=>s+v[w][k],0)/means.length));
 for(const [i,name] of names.entries()){const x=192+i*200;mat+=t(x,91,name,14,true)+t(x,112,"256 bits",13)+t(x+92,112,"264 bits",13);}
 for(const [i,a] of [...means,avg].entries()){const y=125+i*43;mat+=t(24,y+26,i===4?"Seed mean":"Seed "+(i+1),16,i===4);for(let k=0;k<4;k++)for(let w=0;w<2;w++){const v=a[w][k],x=192+k*200+w*92,n=Math.abs(v).toFixed(2);mat+=`<rect x="${x}" y="${y}" width="92" height="39" fill="${n==='0.00'?'#eee':(k===3?-v:v)>0?'#d5e5e9':'#f0e2d5'}" stroke="white"/>`+t(x+15,y+25,n==='0.00'?n:(v<0?"−":"+")+n,16,true);}}
 mat+=t(24,367,"Lower homophone exposure is favorable; higher other proxies are favorable. No human-memory inference.",15)+end;
 return {"glimmerfable-semantic-floor-transfer.svg":svg,"glimmerfable-semantic-floor-deltas.svg":mat};
}
const root=new URL('../',import.meta.url),d=JSON.parse(readFileSync(new URL('semantic-floor-results-v1.json',root),'utf8'));
for(const [name,svg] of Object.entries(figures(d))){const p=new URL('figures/'+name,root);if(process.argv.includes('--check'))assert.equal(readFileSync(p,'utf8'),svg);else writeFileSync(p,svg);}
