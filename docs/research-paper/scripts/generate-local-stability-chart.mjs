import assert from 'node:assert/strict';
import {readFileSync,writeFileSync} from 'node:fs';
function localFigure(d){
 const t=(x,y,v,z=16,b=false)=>`<text x="${x}" y="${y}" font-size="${z}" ${b?'font-weight="700"':''}>${v}</text>`;
 let s=`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1000 490" role="img" aria-labelledby="t d"><title id="t">Local pruning does not preserve actual encoded outputs</title><desc id="d">All three policies change every non-incumbent output at both widths.</desc><rect width="1000" height="490" fill="white"/><g font-family="Arial,Helvetica,sans-serif" fill="#172735">`;
 s+=t(24,34,"Local pruning does not preserve encoded sentences",24,true)+t(24,60,"Four matched seeds; all-slot and non-incumbent changed fractions",16)+t(305,99,"All locked slots",16,true)+t(655,99,"Non-incumbent slots only",16,true);
 for(const [i,p] of d.policies.entries())for(const [j,w] of p.widths.entries()){
 const y=118+i*100+j*42;s+=t(24,y+20,p.id+" · "+w.bits,16,j===0);
 for(const [x,v,color] of [[305,w.allChanged,"#92aab6"],[655,w.novelChanged,"#325b70"]])s+=`<rect x="${x}" y="${y}" width="240" height="28" fill="#eee"/><rect x="${x}" y="${y}" width="${240*v}" height="28" fill="${color}"/>`+t(x+250,y+20,(100*v).toFixed(1)+"%",15,true);
 }
 s+=t(24,441,"2,176/2,176 non-incumbent observations changed; normalized token distance 99.98–100%.",16,true)+t(24,465,"Actual output remapping, not cross-codec compatibility or human recall.",15)+"</g></svg>\n";return s;
}
const root=new URL('../',import.meta.url),d=JSON.parse(readFileSync(new URL('local-pruning-stability-results-v1.json',root),'utf8')),p=new URL('figures/glimmerfable-local-remapping.svg',root),svg=localFigure(d);
if(process.argv.includes('--check'))assert.equal(readFileSync(p,'utf8'),svg);else writeFileSync(p,svg);
