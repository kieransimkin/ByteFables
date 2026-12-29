import assert from 'node:assert/strict';
import {readFileSync,writeFileSync} from 'node:fs';
const figure=d=>{
const t=(x,y,v,z=14,b=false)=>`<text x="${x}" y="${y}" font-size="${z}"${b?' font-weight="700"':''}>${v}</text>`;
let s=`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1000 520" role="img" aria-label="Observed text and grammar contributions to semantic score"><title>Semantic-context decomposition results</title><rect width="1000" height="520" fill="white"/><g font-family="Arial,Helvetica,sans-serif" fill="#172735">`+t(24,35,"Semantic score changes are entirely text-associated",23,true)+t(24,64,"127 frozen candidates · 64 fresh common fixtures · 8,128 matched pairs",15);
s+=t(24,104,"Mean absolute effect (percentage points)",17,true);
for(const [i,w] of [32,33].entries()){const x=d.byWidth[w],y=132+i*85;s+=t(24,y+15,`${w*8}-bit`,16,true)+t(150,y+15,"Text",14)+`<rect x="225" y="${y}" width="${(x.meanAbsoluteTextEffect*100*320).toFixed(3)}" height="20" fill="#235f59"/>`+t(225+x.meanAbsoluteTextEffect*100*320+10,y+16,(x.meanAbsoluteTextEffect*100).toFixed(3),15,true)+t(150,y+42,"Grammar",14)+t(230,y+42,"0.000",15,true);}
s+=t(24,322,"Local-to-story score correlation (Pearson r)",17,true);
for(const [i,w] of [32,33].entries()){const x=d.byWidth[w].localNativeCorrelation,y=350+i*37,start=Math.min(500,500+x*250);s+=t(24,y+15,`${w*8}-bit`,15,true)+`<path d="M250 ${y+10}H750" stroke="#a8b2b9"/><path d="M500 ${y-3}V${y+23}" stroke="#73818d"/><rect x="${start.toFixed(3)}" y="${y}" width="${Math.abs(x*250).toFixed(3)}" height="19" fill="#a36d2d"/>`+t(x>=0?500+x*250+8:start-62,y+15,x.toFixed(3),14,true);}
s+=t(24,447,"All 8,128 pairs mutually parse; all change wording; all cross-grammar scores exactly equal.",15,true)+t(24,474,"Observed finite-panel equality, not universal invariance or human recall evidence.",14)+t(24,498,"Source: semantic-context-results-v1.json; run 52509493722.",14);
return s+"</g></svg>\n";
};
const root=new URL('../',import.meta.url),d=JSON.parse(readFileSync(new URL('semantic-context-results-v1.json',root),'utf8')),p=new URL('figures/glimmerfable-semantic-context-results.svg',root),svg=figure(d);
if(process.argv.includes('--check'))assert.equal(readFileSync(p,'utf8'),svg);else writeFileSync(p,svg);
