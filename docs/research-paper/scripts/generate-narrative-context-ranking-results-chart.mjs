import assert from 'node:assert/strict';
import {readFileSync,writeFileSync} from 'node:fs';
const figure=d=>{
 const t=(x,y,s,z=14,b=false)=>`<text x="${x}" y="${y}" font-size="${z}"${b?' font-weight="700"':''}>${s}</text>`;
 let s=`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1100 630" role="img" aria-label="Narrative ranking half-tie accuracy across splits and held-out context model failures"><title>Lexical context ranking does not generalise on the diagnostic benchmark</title><rect width="1100" height="630" fill="white"/><g font-family="Arial,Helvetica,sans-serif" fill="#172735">`+t(24,34,"Lexical context ranking does not generalise on this benchmark",24,true)+t(24,62,"Pairwise accuracy (%), half credit for ties; 24 train / 12 development / 12 holdout pairs");
 const x=230,scale=7.4;
 for(const v of [0,25,50,75,100])s+=`<path d="M${x+v*scale} 99V421" stroke="${v===50?'#84949a':'#e1e7e9'}"${v===50?' stroke-dasharray="4 3"':''}/>`+t(x+v*scale-7,91,String(v),12);
 const keys=[["constant","Constant"],["sentenceMean","Sentence mean"],["frozenCoherence","Frozen coherence"],["tokenLocality","Token locality"],["surfaceRanker","Surface ranker"],["transitionRanker","Transition ranker"],["contextRanker","Context ranker"]];
 for(const [i,[k,label]] of keys.entries()){
 const y=108+i*44;s+=t(24,y+17,label,14,true);
 for(const [j,split] of ["train","development","holdout"].entries()){
 const v=d.summary[split][k].overall.halfTieAccuracy*100;
 s+=`<rect x="${x}" y="${y+j*12}" width="${(v*scale).toFixed(2)}" height="9" fill="${["#235f59","#648ba5","#a36d2d"][j]}"/>`+t(x+v*scale+5,y+j*12+9,v.toFixed(1),11);
 }
 }
 for(const [j,name] of ["Training","Development","Holdout"].entries())s+=`<rect x="${24+j*200}" y="440" width="13" height="13" fill="${["#235f59","#648ba5","#a36d2d"][j]}"/>`+t(44+j*200,451,name);
 s+=t(24,482,"Context ranker: holdout outcomes by contrast type (win / tie / loss)",16,true);
 for(const [j,k] of ["order","referent","temporal","causal"].entries()){
 const q=d.summary.holdout.contextRanker.byKind[k];s+=t(24+j*265,512,k+": "+q.win+" / "+q.tie+" / "+q.loss,15);
 }
 s+=t(24,549,"All three held-out referent contrasts are wrong; causal contrasts all tie.",15,true)+t(24,575,"Public synthetic diagnostic, shared templates, not independent human evaluation.",14)+t(24,602,"Source: narrative-context-ranking-results-v1.json; run 52674351604.",13);
 return s+"</g></svg>\n";
};
const root=new URL('../',import.meta.url),d=JSON.parse(readFileSync(new URL('narrative-context-ranking-results-v1.json',root),'utf8')),p=new URL('figures/glimmerfable-narrative-context-ranking-results.svg',root),svg=figure(d);
if(process.argv.includes('--check'))assert.equal(readFileSync(p,'utf8'),svg);else writeFileSync(p,svg);
