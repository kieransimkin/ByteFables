import {readFileSync,writeFileSync} from 'node:fs';
import assert from 'node:assert/strict';
function charts(d){
 const start=(h,title,desc)=>`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1000 ${h}" width="1000" height="${h}" role="img" aria-labelledby="t d"><title id="t">${title}</title><desc id="d">${desc}</desc><rect width="1000" height="${h}" fill="white"/><g font-family="Arial,Helvetica,sans-serif" fill="#172735">`;
 const txt=(x,y,s,z=16,b=false,a="")=>`<text x="${x}" y="${y}" font-size="${z}" ${b?'font-weight="700"':''} ${a}>${s}</text>`,end="</g></svg>\n";
 const p=d.pruning.directed,n=p.qualified+p.duplicate;let pie=start(340,"Directed pruning repeatedly proposed the same word type","Eleven of eighteen pruning attempts were duplicate genomes, seven were qualified new proposals. All targeted or.");
 pie+=txt(24,34,"Directed pruning: repeated targets limit exploration",24,true)+txt(24,60,"18 pruning attempts across six seeds; rotation attempts excluded",16);
 let a=-Math.PI/2;const cx=180,cy=189,r=106;
 for(const [i,v] of [p.duplicate,p.qualified].entries()){const b=a+2*Math.PI*v/n,pt=t=>`${(cx+r*Math.cos(t)).toFixed(5)} ${(cy+r*Math.sin(t)).toFixed(5)}`;pie+=`<path d="M ${cx} ${cy} L ${pt(a)} A ${r} ${r} 0 ${b-a>Math.PI?1:0} 1 ${pt(b)} Z" fill="${i?'#a7bec9':'#325b70'}" stroke="white" stroke-width="2"/>`;const m=(a+b)/2;pie+=txt((cx+r*.63*Math.cos(m)).toFixed(2),(cy+r*.63*Math.sin(m)+5).toFixed(2),(v/n*100).toFixed(1)+"%",18,true,`text-anchor="middle" fill="${i?'#172735':'white'}"`);a=b;}
 pie+=txt(345,128,`${p.duplicate}/18 duplicate proposals`,21,true)+txt(345,160,`${p.qualified}/18 qualified new proposals`,21,true)+txt(345,206,"All 18 targeted the word “or”.",19)+txt(345,236,"Random pruning: 18/18 qualified, no duplicates.",17)+txt(24,323,"Proposal outcomes, not independent memory observations or proof of model quality.",15)+end;
 const means=d.runs.map(run=>[0,1].map(w=>[0,1,2,3].map(k=>{const m=a=>a.finalists.reduce((s,f)=>s+f.delta[w][k],0)/a.finalists.length;return m(run.arms[1])-m(run.arms[0]);})));
 const avg=[0,1].map(w=>[0,1,2,3].map(k=>means.reduce((s,m)=>s+m[w][k],0)/means.length));
 let mat=start(480,"Paired directed minus random differences across six seeds","All six paired differences and equal-weight seed means. Positive values for homophone exposure are unfavorable.");
 mat+=txt(24,35,"Six-seed replication: no consistent directed advantage",24,true)+txt(24,60,"Directed minus random, percentage points; all locked slots included",16);
 for(const [k,name] of ["Coherence","Recall distinctiveness","Semantic distinctiveness","Homophone exposure"].entries()){let x=176+k*202;mat+=txt(x+96,90,name,15,true,'text-anchor="middle"')+txt(x+48,112,"256",14,false,'text-anchor="middle"')+txt(x+144,112,"264",14,false,'text-anchor="middle"');}
 for(const [i,m] of [...means,avg].entries()){const y=125+i*43;mat+=txt(24,y+25,i===6?"Seed mean":"Seed "+(i+1),16,i===6);for(let k=0;k<4;k++)for(let w=0;w<2;w++){const v=m[w][k],x=176+k*202+w*96,abs=Math.abs(v).toFixed(2);mat+=`<rect x="${x}" y="${y}" width="96" height="39" fill="${abs==='0.00'?'#eeeeee':(k===3?-v:v)>0?'#d5e5e9':'#f0e2d5'}" stroke="white"/>`+txt(x+48,y+25,abs==='0.00'?abs:(v<0?"−":"+")+abs,16,true,'text-anchor="middle"');}}
 mat+=txt(24,452,"Lower homophone exposure is favorable; higher values are favorable for other proxies.",15)+txt(24,472,"32 held-out stories per width; six seed replicates, not human memory data.",15)+end;
 return {"glimmerfable-directed-replication-duplicates.svg":pie,"glimmerfable-directed-replication-deltas.svg":mat};
}
const root=new URL('../',import.meta.url);
const d=JSON.parse(readFileSync(new URL('directed-replication-results-v1.json',root),'utf8'));
for(const [name,svg] of Object.entries(charts(d))){const p=new URL('figures/'+name,root);if(process.argv.includes('--check'))assert.equal(readFileSync(p,'utf8'),svg);else writeFileSync(p,svg);}
