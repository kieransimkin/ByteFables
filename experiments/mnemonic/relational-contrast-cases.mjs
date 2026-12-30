import assert from 'node:assert/strict';
import {relation} from './narrative-relations.mjs';
export const SPLITS=Object.freeze(['train','development','holdout']);
export const KINDS=Object.freeze(['assigned','before','causes']);
const cap=s=>s[0].toUpperCase()+s.slice(1);
// Generator is independent of the text parser; each semantic record is rendered by a fixed paraphrase.
export function render(r,style){
 const {type,subject:a,object:b,positive:p}=r;
 assert.ok(style===0||style===1);
 if(type==='assigned')return style===0?cap(b)+' was '+(p?'':'not ')+'assigned to '+a+'.':cap(a)+' had '+(p?'':'no ')+'assignment for '+b+'.';
 if(type==='before')return style===0?cap(a)+' happened '+(p?'':'not ')+'before '+b+'.':cap(b)+' happened '+(p?'':'not ')+'after '+a+'.';
 if(type==='causes')return style===0?cap(a)+(p?' caused ':' did not cause ')+b+'.':cap(b)+' was '+(p?'':'not ')+'caused by '+a+'.';
 throw Error('Unknown relation');
}
export function cases(manifest){
 assert.equal(manifest.schema,'BFL-relational-scenarios/1');assert.equal(manifest.families.length,12);
 const out=[],ids=new Set(),splits={train:0,development:0,holdout:0};
 for(const f of manifest.families){
  assert.ok(!ids.has(f.id)&&SPLITS.includes(f.split));ids.add(f.id);splits[f.split]++;
  const [a,b]=f.actors,[x,y,z]=f.items,[t,u,v]=f.events,[c,d,e]=f.causes;
  for(const xs of [f.actors,f.items,f.events,f.causes])assert.equal(new Set(xs).size,xs.length);
  for(const orientation of [0,1]){
   const [A,B]=orientation?[b,a]:[a,b], [T,U,V]=orientation?[v,u,t]:[t,u,v], [C,D]=orientation?[d,c]:[c,d];
   const groups=[
    {kind:'assigned',facts:[relation('assigned',A,x),relation('assigned',B,y)],claims:[
      ['entailed',relation('assigned',A,x)],['contradicted',relation('assigned',B,x)],['unknown',relation('assigned',A,z)]]},
    {kind:'before',facts:[relation('before',T,U),relation('before',U,V)],claims:[
      ['entailed',relation('before',T,V)],['contradicted',relation('before',V,T)],['unknown',relation('before',T,'unrecorded')]]},
    {kind:'causes',facts:[relation('causes',C,D),relation('causes',D,C,false),relation('causes',D,e)],claims:[
      ['entailed',relation('causes',C,D)],['contradicted',relation('causes',D,C)],['unknown',relation('causes',C,e)]]}
   ];
   for(const g of groups)for(const style of [0,1])for(const polarity of [true,false])for(const [label,q] of g.claims){
    const query={...q,positive:polarity};
    const expected=polarity||label==='unknown'?label:label==='entailed'?'contradicted':'entailed';
    // Reverse context order too: no last-fact shortcut.
    const facts=style?[...g.facts].reverse():g.facts;
    out.push({id:[f.id,g.kind,orientation,style,Number(polarity),label].join(':'),family:f.id,split:f.split,kind:g.kind,style,orientation,polarity,
      facts,query,expected,context:facts.map(r=>render(r,style)),claim:render(query,1-style)});
   }
  }
 }
 assert.deepEqual(splits,{train:6,development:3,holdout:3});assert.equal(out.length,864);assert.equal(new Set(out.map(r=>r.id)).size,out.length);
 return out;
}
