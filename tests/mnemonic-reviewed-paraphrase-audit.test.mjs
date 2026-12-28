import test from 'node:test';
import assert from 'node:assert/strict';
import {auditReviewedParaphrases,classifyAccepted,createClauseChecker,reviewDigest} from '../experiments/mnemonic/audit-reviewed-paraphrases.mjs';
const checker=createClauseChecker({resources:{sentences:[{graph:{start:'s',nodes:{
 s:{accept:false,edges:[{words:['carlos'],to:'a'}]},
 a:{accept:false,edges:[{words:['repaired','fixed'],to:'b'}]},
 b:{accept:false,edges:[{words:['clocks'],to:'c'}]},
 c:{accept:true,edges:[]}
}}}]}});
test('accepted surface changes distinguish exact contextual substitutions from other rewrites',()=>{
 assert.equal(classifyAccepted('Carlos repaired clocks.','Carlos fixed clocks.',checker),'singleWordSameGrammar');
 assert.equal(classifyAccepted('Carlos repaired clocks.','Carlos mended clocks.',checker),'singleWordOutsideGrammar');
 assert.equal(classifyAccepted('Carlos repaired clocks.','CARLOS repaired clocks',checker),'sameWords');
 assert.equal(classifyAccepted('Carlos repaired clocks.','Clocks were repaired by Carlos.',checker),'otherRewrite');
 assert.equal(classifyAccepted('Carlos repaired clocks.','Carlos fixed clocks 2.',checker),'otherRewrite');
 assert.equal(classifyAccepted('Carlos repaired clocks.','Carlos. Fixed clocks.',checker),'otherRewrite');
});
function fixture(){
 const bank={schema:'BFL-paraphrase-bank/1',sourceRun:51981473040,groups:Array.from({length:32},(_,i)=>({
  groupId:i.toString(16).padStart(24,'0'),split:i<8?'screen':'holdout',stories:['compact23','control24'].map(codec=>({codec,clause:'Carlos repaired clocks.',story:'Carlos repaired clocks. Snails fled.'}))
 }))};
 const source='Carlos repaired clocks.',candidate='Carlos fixed clocks.',review_id=reviewDigest([source,candidate]);
 const packet={schema:'potbot-blind-paraphrase-review-v1',items:[{review_id,source,candidate}]};
 const packet_sha256=reviewDigest(packet);
 const attempts=bank.groups.slice(0,8).flatMap(g=>g.stories.flatMap(s=>[0,1,2].map(j=>({
  case_id:'bf-'+g.groupId+'-'+s.codec+'-clause-'+j,source_id:reviewDigest(source),
  status:g===bank.groups[0]&&s.codec==='compact23'&&j===0?'review':'unscored',
  review_id:g===bank.groups[0]&&s.codec==='compact23'&&j===0?review_id:null
 }))));
 const index={schema:'potbot-blind-paraphrase-index-v1',packet_sha256,fixture:['potbot-bytefables-diversity-v1','standard','screen','1'.repeat(64)],controls:{},runs:[{identity:'2'.repeat(64),target:{id:'gen',model:'generator',revision:'pin'},profile:'raw-v1',attempts}]};
 const reviews=['a','b'].map(reviewer_id=>({reviewer_id,packet_sha256,ratings:[{review_id,relation:'equivalent',fluent:true}]}));
 const checkers={compact23:checker,control24:checker};
 return {bank,packet,index,reviews,checkers};
}
const run=f=>auditReviewedParaphrases(f.bank,f.packet,f.index,f.reviews,f.checkers,{unit:'clause'});
test('review audit retains all assigned attempts, paired groups and distinct accepted shape counts',()=>{
 const f=fixture(),result=run(f),r=result.runs[0],c=r.totals.compact23;
 assert.equal(c.planned,24);assert.equal(c.outcomes.accepted,1);assert.equal(c.outcomes.unscored,23);
 assert.equal(c.acceptedShapes.singleWordSameGrammar,1);assert.equal(r.totals.control24.outcomes.unscored,24);
 assert.deepEqual(c.acceptedFractionBounds,[1/24,1]);assert.equal(r.pairedGroups.length,8);
 assert.ok(!JSON.stringify(result).includes('Carlos'));
 f.reviews[1].ratings[0].relation='neither';
 assert.equal(run(f).runs[0].totals.compact23.outcomes.unresolved,1);
 f.reviews[1].ratings=[];
 assert.equal(run(f).runs[0].totals.compact23.outcomes.unreviewed,1);
});
test('mismatched public sources, missing attempts, tampering, duplicated and self reviewers reject',()=>{
 for(const change of [
  f=>f.index.runs[0].attempts.pop(),
  f=>f.index.runs[0].attempts[0].source_id='0'.repeat(64),
  f=>f.packet.items[0].candidate='Carlos broke clocks.',
  f=>f.reviews[1].reviewer_id='a',
  f=>f.reviews[1].reviewer_id='generator',
  f=>f.index.fixture[0]='different-suite',
  f=>f.index.runs[0].attempts[1].case_id=f.index.runs[0].attempts[0].case_id
 ]){const f=fixture();change(f);assert.throws(()=>run(f));}
});
test('digest canonicalizes object key order without changing array order',()=>{
 assert.equal(reviewDigest({b:2,a:1}),reviewDigest({a:1,b:2}));
 assert.notEqual(reviewDigest(['abc','def']),reviewDigest(['def','abc']));
});
