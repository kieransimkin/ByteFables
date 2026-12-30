import assert from 'node:assert/strict';
export const SPLITS=Object.freeze(['train','development','holdout']);
export const KINDS=Object.freeze(['order','referent','temporal','causal']);
export const EPSILON=1e-12;
const words=t=>t.toLowerCase().match(/[a-z]+/g)??[];
const bag=t=>JSON.stringify(words(t).sort());
const sentences=t=>t.split('. ').map(s=>s.endsWith('.')?s:s+'.');
const normalized=t=>t.toLowerCase().replace(/\s+/g,' ').trim();
const exactKeys=(r,keys)=>assert.deepEqual(Object.keys(r).sort(),keys.slice().sort());
export function validateCorpus(c){
 exactKeys(c,['schema','version','license','source','labelPolicy','families']);
 assert.equal(c.schema,'BFL-narrative-contrast-corpus/1');assert.equal(c.version,1);assert.equal(c.license,'MIT');
 for(const k of ['source','labelPolicy'])assert.ok(typeof c[k]==='string'&&c[k].length>0);
 assert.equal(c.families.length,12);
 const ids=new Set(),pairIds=new Set(),texts=new Set(),sentenceOwners=new Map(),counts=Object.fromEntries(SPLITS.map(s=>[s,0]));
 for(const f of c.families){
  exactKeys(f,['id','split','pairs']);assert.match(f.id,/^[a-z][a-z-]+$/);assert.ok(!ids.has(f.id));ids.add(f.id);
  assert.ok(SPLITS.includes(f.split));counts[f.split]++;
  assert.deepEqual(f.pairs.map(p=>p.kind),KINDS);
  for(const p of f.pairs){
   exactKeys(p,['id','kind','positive','negative','rationale']);assert.equal(p.id,f.id+'-'+p.kind);assert.ok(!pairIds.has(p.id));pairIds.add(p.id);
   assert.ok(typeof p.rationale==='string'&&p.rationale.length>=12);
   for(const t of [p.positive,p.negative]){
    assert.ok(typeof t==='string'&&t.length<1024&&/^[A-Z][A-Za-z ,.'-]+\.$/.test(t));
    const key=normalized(t);assert.ok(!texts.has(key),'Duplicate story');texts.add(key);
    const ss=sentences(t);assert.ok(ss.length>=3&&ss.length<=6);
    for(const s of ss){const k=normalized(s);assert.ok(!sentenceOwners.has(k)||sentenceOwners.get(k)===f.id,'Sentence leakage across families');sentenceOwners.set(k,f.id);}
   }
   assert.equal(bag(p.positive),bag(p.negative),'Unmatched token multiset');
   const a=sentences(p.positive),b=sentences(p.negative);
   assert.equal(a.length,b.length);
   if(p.kind==='order')assert.deepEqual([...a].sort(),[...b].sort(),'Order contrast changes sentence content');
   else{
    assert.deepEqual(a.slice(0,-1),b.slice(0,-1),'Contrast modifies context');
    assert.notEqual(a.at(-1),b.at(-1));
   }
  }
 }
 assert.deepEqual(counts,{train:6,development:3,holdout:3});
 return {families:ids.size,pairs:pairIds.size,stories:texts.size,bySplit:Object.fromEntries(SPLITS.map(s=>[s,{families:counts[s],pairs:counts[s]*KINDS.length}]))};
}
export function evaluate(c,scorers){
 validateCorpus(c);
 const names=Object.keys(scorers);
 assert.ok(names.length>0&&names.every(k=>typeof scorers[k]==='function'));
 const rows=c.families.flatMap(f=>f.pairs.map(p=>{
  const scores=Object.fromEntries(names.map(k=>{
   // The scorer sees only story text: never identifiers, class labels, edit metadata or counterpart.
   const a=scorers[k](p.positive),b=scorers[k](p.negative);
   for(const x of [a,b])assert.ok(x===null||Number.isFinite(x),'Invalid score');
   const margin=a===null||b===null?null:a-b;
   assert.ok(margin===null||Number.isFinite(margin));
   return [k,{positive:a,negative:b,margin,outcome:margin===null?'missing':margin>EPSILON?'win':margin< -EPSILON?'loss':'tie'}];
  }));
  return {id:p.id,family:f.id,split:f.split,kind:p.kind,scores};
 }));
 const summarize=(rs,k)=>{
  const counts={win:0,tie:0,loss:0,missing:0};for(const r of rs)counts[r.scores[k].outcome]++;
  const n=rs.length,valid=n-counts.missing;
  return {...counts,n,evaluated:valid,strictAccuracy:valid?counts.win/valid:null,halfTieAccuracy:valid?(counts.win+.5*counts.tie)/valid:null};
 };
 const summary=Object.fromEntries(SPLITS.map(split=>[split,Object.fromEntries(names.map(k=>{
  const rs=rows.filter(r=>r.split===split),fs=c.families.filter(f=>f.split===split);
  return [k,{overall:summarize(rs,k),byKind:Object.fromEntries(KINDS.map(kind=>[kind,summarize(rs.filter(r=>r.kind===kind),k)])),
   strictFamilyWins:fs.filter(f=>rs.filter(r=>r.family===f.id).every(r=>r.scores[k].outcome==='win')).length,families:fs.length}];
 }))]));
 return {rows,summary};
}
