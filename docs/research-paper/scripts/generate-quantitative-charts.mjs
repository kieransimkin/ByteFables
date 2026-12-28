// Deterministic figures from committed, digest-verified summary ledgers.
import {readFileSync,writeFileSync} from 'node:fs';
import assert from 'node:assert/strict';
function figures(risk,width){
 const assert=(ok)=>{if(!ok)throw Error("Invalid figure source ledger")};
 const start=(h,t,d)=>`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 900 ${h}" width="900" height="${h}" role="img" aria-labelledby="t d"><title id="t">${t}</title><desc id="d">${d}</desc><rect width="900" height="${h}" fill="white"/><g font-family="Arial,Helvetica,sans-serif" fill="#172735">`;
 const text=(x,y,s,z=17,b=false,more="")=>`<text x="${x}" y="${y}" font-size="${z}"${b?' font-weight="700"':''} ${more}>${s}</text>`;
 const rect=(x,y,w,h,c)=>`<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${c}" stroke="#fff"/>`;
 const end="</g></svg>\n", n=x=>Number(x.toFixed(5)), pp=x=>(x*100).toFixed(3), signed=x=>(x>=0?"+":"−")+Math.abs(x*100).toFixed(2);
 const vals=risk.bySize["33"].allocatedDelta, total=risk.bySize["33"].penaltyDelta, idx=[3,1,2,0], labels=["Vocabulary homophones","Near phones","Cross-clause repeats","Missing pronunciation"], colors=["#325b70","#8fa8b4","#dce5e9","#ffffff"];
 assert(risk.keys.join(",")==="missingPronunciation,nearPhones,crossClauseRepeat,vocabularyHomophone"&&total>0&&vals.every(x=>x>=0)&&Math.abs(vals.reduce((a,b)=>a+b,0)-total)<1e-12);
 let pie=start(380,"Composition of the 264-bit proxy penalty increase","Shares of the mean paired increase in the recall-distinctiveness penalty; equal fractional accounting, not human-memory causes.");
 pie+=text(28,36,"What accounts for the 264-bit penalty increase?",24,true)+text(28,63,"Share of +"+pp(total)+" percentage points of mean proxy penalty",17);
 let angle=-Math.PI/2;const cx=185,cy=205,rad=112;
 for(const [j,i] of idx.entries()){const v=vals[i];if(!v)continue;const next=angle+2*Math.PI*v/total,p=a=>`${n(cx+rad*Math.cos(a))} ${n(cy+rad*Math.sin(a))}`;pie+=`<path d="M ${cx} ${cy} L ${p(angle)} A ${rad} ${rad} 0 ${next-angle>Math.PI?1:0} 1 ${p(next)} Z" fill="${colors[j]}" stroke="#fff" stroke-width="2"/>`;const mid=(angle+next)/2;pie+=text(n(cx+rad*.66*Math.cos(mid)),n(cy+rad*.66*Math.sin(mid)+5),(v/total*100).toFixed(1)+"%",16,true,`text-anchor="middle" fill="${j===0?"white":"#172735"}"`);angle=next;}
 for(const [j,i] of idx.entries()){const y=115+j*47;pie+=`<rect x="350" y="${y-15}" width="22" height="22" fill="${colors[j]}" stroke="#325b70"/>`+text(385,y+1,labels[j],17,true)+text(690,y+1,pp(vals[i])+" pp",17)+text(854,y+1,(vals[i]/total*100).toFixed(1)+"%",17,false,'text-anchor="end"');}
 pie+=text(28,350,"Eight finalists × 32 stories at 264 bits; paired against frozen NubFable Compact23.",15)+text(28,371,"Equal-split proxy accounting; no human recall or causal inference.",15)+end;
 assert(width.columns.join(",")==="coherent,recallDistinctiveness,semanticDistinctiveness"&&width.candidates.length===4&&width.config.holdoutPerSize===32);
 let matrix=start(405,"Paired held-out proxy differences for width-balanced finalists","Every distinct finalist at both entropy widths. Signed values are percentage-point differences from frozen NubFable Compact23.");
 matrix+=text(28,36,"Width-balanced finalists: paired proxy differences",24,true)+text(28,62,"All four distinct candidates; 32 held-out stories per width per seed",17);
 const centers=[300,530,760], names=["Coherence","Recall distinctiveness","Semantic distinctiveness"];
 for(let m=0;m<3;m++){matrix+=text(centers[m],92,names[m],16,true,'text-anchor="middle"')+text(centers[m]-52,115,"256 bits",14,false,'text-anchor="middle"')+text(centers[m]+52,115,"264 bits",14,false,'text-anchor="middle"');}
 for(const [j,c] of width.candidates.entries()){const y=130+j*53;matrix+=text(28,y+28,c.id.slice(0,8),17,true);for(let m=0;m<3;m++)for(const [k,size] of ["32","33"].entries()){const v=c.deltaByWidth[size][m];assert(Number.isFinite(v));const x=centers[m]-104+k*104;matrix+=rect(x,y,104,46,v>0?"#d5e5e9":v<0?"#f0e2d5":"#eee")+text(x+52,y+29,signed(v),17,true,'text-anchor="middle"');}}
 matrix+=text(28,371,"Values in percentage points; + improves the proxy, − worsens it.",15)+text(28,393,"Two seeds, overlapping selections; no policy superiority or human recall claim.",15)+end;
 return {"glimmerfable-penalty-composition.svg":pie,"glimmerfable-width-balanced-deltas.svg":matrix};
}
const root=new URL('../',import.meta.url);
const read=p=>JSON.parse(readFileSync(new URL(p,root),'utf8'));
for(const [name,svg] of Object.entries(figures(read('fixed-panel-risk-accounting-results-v1.json'),read('width-balanced-results-v1.json')))){
 const path=new URL('figures/'+name,root);
 if(process.argv.includes('--check')) assert.equal(readFileSync(path,'utf8'),svg,name+' is stale');
 else writeFileSync(path,svg);
}
