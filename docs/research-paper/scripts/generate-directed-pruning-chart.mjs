import {readFileSync,writeFileSync} from 'node:fs';
import assert from 'node:assert/strict';
function figure(d){
 const rows=d.runs.flatMap((r,i)=>r.arms.map(a=>({seed:i+1,policy:a.policy,v:[0,1].map(w=>[0,1,2,3].map(k=>a.finalists.reduce((s,f)=>s+f.delta[w][k],0)/a.finalists.length))})));
 const txt=(x,y,s,size=16,bold=false,attr='')=>`<text x="${x}" y="${y}" font-size="${size}" ${bold?'font-weight="700"':''} ${attr}>${s}</text>`;
 let svg='<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1000 390" width="1000" height="390" role="img" aria-labelledby="t d"><title id="t">Directed versus random vocabulary pruning</title><desc id="d">Mean paired proxy changes per seed and policy, including frozen incumbents. Positive homophone exposure is unfavorable, unlike the other metrics.</desc><rect width="1000" height="390" fill="white"/><g font-family="Arial,Helvetica,sans-serif" fill="#172735">';
 svg+=txt(24,35,"Directed pruning: mixed effects across widths",24,true)+txt(24,60,"Mean of two locked slots per arm and seed, including incumbents; percentage points",16);
 const names=["Coherence","Recall distinctiveness","Semantic distinctiveness","Homophone exposure"];
 for(let k=0;k<4;k++){const x=275+k*202;svg+=txt(x,92,names[k],15,true,'text-anchor="middle"')+txt(x-48,114,"256",14,false,'text-anchor="middle"')+txt(x+48,114,"264",14,false,'text-anchor="middle"');}
 for(const [i,r] of rows.entries()){const y=130+i*49;svg+=txt(24,y+18,"Seed "+r.seed,15,true)+txt(24,y+36,r.policy,13);for(let k=0;k<4;k++)for(let w=0;w<2;w++){const v=r.v[w][k],x=179+k*202+w*96, good=k===3?-v:v;svg+=`<rect x="${x}" y="${y}" width="96" height="43" fill="${Math.abs(v)<1e-7?'#eeeeee':good>0?'#d5e5e9':'#f0e2d5'}" stroke="white"/>`+txt(x+48,y+27,Math.abs(v)<0.005?"0.00":(v>0?"+":"−")+Math.abs(v).toFixed(2),16,true,'text-anchor="middle"');}}
 svg+=txt(24,349,"Lower homophone exposure is favorable; higher values are favorable for the other three metrics.",15)+txt(24,371,"32 held-out public stories per width and model. Two seeds; no human recall or superiority claim.",15)+'</g></svg>\n';return svg;
}
const root=new URL('../',import.meta.url);
const d=JSON.parse(readFileSync(new URL('directed-pruning-results-v1.json',root),'utf8'));
const p=new URL('figures/glimmerfable-directed-pruning-results.svg',root), svg=figure(d);
if(process.argv.includes('--check')) assert.equal(readFileSync(p,'utf8'),svg); else writeFileSync(p,svg);
