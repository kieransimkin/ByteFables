// Pattern-mixture multiple-imputation tipping-point analysis for delayed exact-word recall.
// Reads only the researcher study key and de-identified scored summary; never raw free-text responses.
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {readFileSync,writeFileSync} from 'node:fs';
import {pathToFileURL} from 'node:url';
import {studentTQuantile} from './compact23-recall-design.mjs';
import {boundedConfidenceAlternatives} from './compact23-recall-bounds-confidence.mjs';

const CODECS=['compact23','control24'];
const mean=xs=>xs.length?xs.reduce((a,b)=>a+b,0)/xs.length:null;
const clamp=(x,lo,hi)=>Math.max(lo,Math.min(hi,x));

function rngFor(seed){
 let state=seed>>>0;if(state===0)state=0x9e3779b9;
 return ()=>{state^=state<<13;state^=state>>>17;state^=state<<5;return (state>>>0)/4294967296;};
}
function gammaSample(shape,rng){
 assert.ok(Number.isFinite(shape)&&shape>=1);
 const d=shape-1/3,c=1/Math.sqrt(9*d);
 for(let attempt=0;attempt<10000;attempt++){
  const u=Math.max(Number.MIN_VALUE,rng()),v=Math.max(Number.MIN_VALUE,rng());
  const z=Math.sqrt(-2*Math.log(u))*Math.cos(2*Math.PI*v),base=1+c*z;
  if(base<=0)continue;
  const cube=base*base*base,accept=Math.max(Number.MIN_VALUE,rng());
  if(accept<1-0.0331*z**4||Math.log(accept)<0.5*z*z+d*(1-cube+Math.log(cube)))return d*cube;
 }
 throw new Error('Beta posterior sampler did not converge');
}
function betaSample(alpha,beta,rng){
 const x=gammaSample(alpha,rng),y=gammaSample(beta,rng);
 return x/(x+y);
}
function variance(xs,center=mean(xs)){
 return xs.length>1?xs.reduce((s,x)=>s+(x-center)**2,0)/(xs.length-1):0;
}
function summarizeCohorts(deltas,alpha){
 const usable=deltas.filter(Number.isFinite);
 if(usable.length<3)return {cohorts:usable.length,meanDifference:null,standardError:null,lowerBound:null,nonInferiority:false};
 const estimate=mean(usable),se=Math.sqrt(variance(usable,estimate)/usable.length);
 const lowerBound=estimate-studentTQuantile(1-alpha,usable.length-1)*se;
 return {cohorts:usable.length,meanDifference:estimate,standardError:se,lowerBound,nonInferiority:null};
}

function prepareObservedData(key,summary,{requireObservedAnchor=true,metric='exactWords'}={}){
 assert.ok(['exactWords','strictRecovery','wordOnlyRecovery','wrongPayloadAccepted','payloadUniqueRecovery','payloadUniqueWrongAccepted'].includes(metric),'Unsupported binary recall endpoint');
 assert.equal(key?.schema,'BFL-compact23-recall-key/1','Unsupported or invalid researcher study key');
 assert.equal(summary?.schema,'BFL-compact23-recall-summary/1','Unsupported or invalid scored recall summary');
 assert.ok(Array.isArray(key.slots)&&key.slots.length>0);
 assert.equal(summary.sourceRun,key.sourceRun,'Summary and key source runs differ');
 assert.deepEqual(summary.ids,key.ids,'Summary and key codec identifiers differ');
 assert.equal(summary.plannedSlots,key.slots.length,'Summary and key planned-slot counts differ');
 assert.ok(Array.isArray(summary.participants)&&Array.isArray(summary.observations));
 assert.equal(summary.submittedSlots,summary.participants.length,'Submitted-slot count does not match participant records');
 assert.equal(summary.missingSlots,summary.plannedSlots-summary.submittedSlots);

 const slots=new Map(),participants=new Map(),observations=new Map(),cohortSlots=new Map();
 for(const slot of key.slots){
  assert.equal(typeof slot.slot,'string');assert.ok(slot.slot.length>0&&!slots.has(slot.slot),'Duplicate study slot');
  assert.ok(Number.isInteger(slot.cohort)&&slot.cohort>=0&&slot.cohort<key.cohorts);
  assert.ok(Array.isArray(slot.items)&&slot.items.length>=2&&slot.items.length%2===0);
  const assigned={compact23:0,control24:0},itemIds=new Set(),positions=new Set();
  for(const item of slot.items){
   assert.ok(CODECS.includes(item.codec),'Unknown codec in study key');
   assert.equal(typeof item.id,'string');assert.ok(!itemIds.has(item.id),'Duplicate item ID in slot');
   assert.ok(Number.isInteger(item.position)&&item.position>=1&&item.position<=slot.items.length);
   assert.ok(!positions.has(item.position),'Duplicate item position in slot');positions.add(item.position);
   itemIds.add(item.id);assigned[item.codec]++;
  }
  assert.equal(positions.size,slot.items.length,'Every participant position must be assigned exactly once');
  assert.ok(assigned.compact23>0&&assigned.compact23===assigned.control24,
   'Each participant must have equal non-zero assignments for both codecs');
  slots.set(slot.slot,{...slot,assigned});
  cohortSlots.set(slot.cohort,(cohortSlots.get(slot.cohort)??0)+1);
 }
 assert.ok(Number.isInteger(key.cohorts)&&key.cohorts>=3);
 for(let cohort=0;cohort<key.cohorts;cohort++)assert.equal(cohortSlots.get(cohort),8,
  'The inferential unit must contain exactly eight planned participants');

 for(const p of summary.participants){
  assert.ok(slots.has(p.slot),'Unknown participant slot in summary');
  assert.equal(typeof p.eligible,'boolean');
  assert.ok(!participants.has(p.slot),'Duplicate participant record');
  participants.set(p.slot,p);
 }
 for(const row of summary.observations){
  const slot=slots.get(row.slot);assert.ok(slot,'Observation references an unknown slot');
  const item=slot.items.find(x=>x.id===row.itemId);assert.ok(item,'Observation references an unknown item');
  assert.equal(row.cohort,slot.cohort);assert.equal(row.codec,item.codec);assert.equal(row.position,item.position);
  assert.ok(participants.has(row.slot),'Observation exists for a slot without a participant record');
  assert.equal(row.eligible,participants.get(row.slot).eligible);
  assert.ok(['missing','blank-attempt','attempted'].includes(row.responseStatus));
  assert.ok(row.result===null||typeof row.result==='object'&&typeof row.result.exactWords==='boolean');
  assert.equal(row.responseStatus==='missing',row.result===null,'Missing status and scored outcome disagree');
  if(row.responseStatus==='blank-attempt')assert.equal(row.result.exactWords,false,'A submitted blank response must score as an observed failure');
  if(row.result!==null){
   assert.equal(typeof row.result[metric],'boolean','Missing or invalid scored binary endpoint: '+metric);
   if(row.responseStatus==='blank-attempt')assert.equal(row.result[metric],false,'Blank response cannot recover or accept a payload');
  }
  const id=row.slot+'\\0'+row.itemId;assert.ok(!observations.has(id),'Duplicate item observation');
  observations.set(id,row);
 }
 for(const [slotId] of participants){
  const slot=slots.get(slotId);
  for(const item of slot.items)assert.ok(observations.has(slotId+'\\0'+item.id),
   'A submitted participant must have one scored row for every assigned item');
 }

 const people=[];
 for(const slot of slots.values()){
  const participant=participants.get(slot.slot),eligible=participant?.eligible===true;
  const observed={compact23:[],control24:[]},assigned={...slot.assigned};
  for(const item of slot.items){
   const row=observations.get(slot.slot+'\\0'+item.id);
   if(eligible&&row?.result!==null&&row?.result!==undefined)observed[item.codec].push(row.result[metric]?1:0);
  }
  people.push({slot:slot.slot,cohort:slot.cohort,eligible,submitted:Boolean(participant),assigned,observed});
 }
 const totals=Object.fromEntries(CODECS.map(codec=>[codec,{
  assigned:people.reduce((n,p)=>n+p.assigned[codec],0),
  observed:people.reduce((n,p)=>n+p.observed[codec].length,0),
  missing:people.reduce((n,p)=>n+p.assigned[codec]-p.observed[codec].length,0),
  successes:people.reduce((n,p)=>n+p.observed[codec].reduce((a,b)=>a+b,0),0)
 }]));
 if(requireObservedAnchor)for(const codec of CODECS)assert.ok(totals[codec].observed>0,
  'At least one eligible observed response per codec is required to anchor the pattern-mixture model');
 const globalRates=Object.fromEntries(CODECS.map(codec=>[codec,totals[codec].observed?totals[codec].successes/totals[codec].observed:null]));
 const cohorts=Array.from({length:key.cohorts},(_,cohort)=>{
  const members=people.filter(p=>p.cohort===cohort);
  const statistics=Object.fromEntries(CODECS.map(codec=>{
   const outcomes=members.flatMap(p=>p.observed[codec]);
   return [codec,{observed:outcomes.length,successes:outcomes.reduce((a,b)=>a+b,0)}];
  }));
  const rates=Object.fromEntries(CODECS.map(codec=>{
   const stat=statistics[codec];
   return [codec,stat.observed?stat.successes/stat.observed:globalRates[codec]];
  }));
  return {cohort,members,rates,statistics};
 });
 return {people,cohorts,totals,globalRates,key};
}

// Sharp finite-sample bounds with arbitrary binary missing outcomes.
// The independent-cohort Hoeffding lower bound is conservative and does not
// rely on a missingness model, a normal approximation or Rubin pooling.
function allAssignedBounds(data,{margin,alpha}){
 const bounds=data.cohorts.map(({members})=>{
  const participantBounds=members.map(person=>{
   const a=person.observed.compact23,b=person.observed.control24;
   const n=person.assigned.compact23,m=person.assigned.control24;
   const sa=a.reduce((x,y)=>x+y,0),sb=b.reduce((x,y)=>x+y,0);
   return {lower:sa/n-(sb+m-b.length)/m,upper:(sa+n-a.length)/n-sb/m};
  });
  return {lower:mean(participantBounds.map(x=>x.lower)),upper:mean(participantBounds.map(x=>x.upper))};
 });
 const lower=mean(bounds.map(x=>x.lower)),upper=mean(bounds.map(x=>x.upper));
 const radius=Math.sqrt(2*Math.log(1/alpha)/bounds.length);
 const lowerConfidenceBound=Math.max(-1,lower-radius);
 return {schema:'BFL-compact23-all-assigned-bounds/1',
  estimand:'All-assigned participant-paired exact-word recall contrast; each content cohort has equal weight.',
  cohorts:bounds.length,plannedParticipants:data.people.length,margin,alphaOneSided:alpha,
  observedCounts:data.totals,
  identificationInterval:{lower,upper,width:upper-lower},
  cohortBounds:bounds,
  confidence:{method:'One-sided Hoeffding bound for independent bounded cohort contrasts',
   radius,lowerConfidenceBound,nonInferiority:lowerConfidenceBound>-margin},
  confidenceAlternatives:boundedConfidenceAlternatives(bounds.map(x=>x.lower),{alpha,margin}),
  assumptions:'Binary outcomes; no assumptions about missing outcome values. Population inference assumes independent content cohorts and targets the mean of their expected full-data contrasts. Within-cohort dependence is unrestricted.',
  warning:'The identification interval bounds the realised complete-data contrast, not a population confidence interval. The Hoeffding lower bound is conservative and cannot repair non-independent cohorts or generalize an unrepresentative sample. No margin is selected.'};
}
export function analyzeRecallAllAssignedBounds(key,summary,{margin=0.10,alpha=0.05}={}){
 assert.ok(Number.isFinite(margin)&&margin>0&&margin<0.5);
 assert.ok(Number.isFinite(alpha)&&alpha>0&&alpha<0.2);
 return allAssignedBounds(prepareObservedData(key,summary,{requireObservedAnchor:false}),{margin,alpha});
}

// Outcome-blind aggregate audit. Reuse the analysis input validator, but
// do not require observed outcomes or emit participant identifiers, scores,
// precise delays, responses, payloads or individual cohort records.
export function auditRecallMissingness(key,summary){
 const data=prepareObservedData(key,summary,{requireObservedAnchor:false});
 const participants=new Map(summary.participants.map(p=>[p.slot,p]));
 const rows=new Map(summary.observations.map(r=>[r.slot+'\\0'+r.itemId,r]));
 const blankCounts=()=>({assigned:0,observed:0,blankAttempts:0,
  unsubmitted:0,ineligible:0,skipped:0});
 const totals=Object.fromEntries(CODECS.map(c=>[c,blankCounts()]));
 const positions=new Map();
 const flow={planned:data.people.length,submitted:0,eligible:0,unsubmitted:0,
  ineligible:0,completeEligible:0,pairedAvailableEligible:0,
  eligibleOnlyCompact23:0,eligibleOnlyControl24:0,eligibleNeither:0};
 const reasons={early:0,late:0,nonadherence:0,multiple:0,unspecified:0};
 const participantCounts=Object.fromEntries(CODECS.map(c=>[c,{unsubmitted:0,ineligible:0,skipped:0}]));
 let width=0;
 for(const slot of key.slots){
  const p=participants.get(slot.slot),eligible=p?.eligible===true;
  const person=data.people.find(x=>x.slot===slot.slot);
  if(!p)flow.unsubmitted++;
  else{
   flow.submitted++;
   if(eligible)flow.eligible++;
   else{
    flow.ineligible++;
    const hasDelay=Number.isFinite(p.delayHours)&&p.delayHours>=0;
    const hasAdherence=typeof p.followedProtocol==='boolean';
    const reasonList=[];
    if(hasDelay&&p.delayHours<22)reasonList.push('early');
    if(hasDelay&&p.delayHours>26)reasonList.push('late');
    if(hasAdherence&&!p.followedProtocol)reasonList.push('nonadherence');
    // Only classify an exclusive reason when both source fields are present.
    const reason=hasDelay&&hasAdherence?(reasonList.length>1?'multiple':reasonList[0]??'unspecified'):'unspecified';
    reasons[reason]++;
   }
  }
  if(eligible){
   const a=person.observed.compact23.length,b=person.observed.control24.length;
   if(a&&b)flow.pairedAvailableEligible++;
   else if(a)flow.eligibleOnlyCompact23++;
   else if(b)flow.eligibleOnlyControl24++;
   else flow.eligibleNeither++;
   if(a===person.assigned.compact23&&b===person.assigned.control24)flow.completeEligible++;
  }
  for(const item of slot.items){
   const row=rows.get(slot.slot+'\\0'+item.id);
   const codec=item.codec;
   if(!positions.has(item.position))positions.set(item.position,Object.fromEntries(CODECS.map(c=>[c,blankCounts()])));
   const category=!p?'unsubmitted':!eligible?'ineligible':row.result===null?'skipped':'observed';
   for(const count of [totals[codec],positions.get(item.position)[codec]]){
    count.assigned++;
    count[category]++;
    if(category==='observed'&&row.responseStatus==='blank-attempt')count.blankAttempts++;
   }
   if(category!=='observed'){
    // Equal weight for each participant within each eight-person cohort,
    // including if assignment counts differ between participants.
    const weight=1/(8*key.cohorts*person.assigned[codec]);
    participantCounts[codec][category]+=weight;
    width+=weight;
   }
  }
 }
 const summarizeCounts=x=>({...x,missing:x.unsubmitted+x.ineligible+x.skipped,
  missingFraction:x.assigned?(x.unsubmitted+x.ineligible+x.skipped)/x.assigned:null});
 const byCodec=Object.fromEntries(CODECS.map(c=>[c,summarizeCounts(totals[c])]));
 for(const c of CODECS){
  assert.equal(byCodec[c].assigned,data.totals[c].assigned);
  assert.equal(byCodec[c].observed,data.totals[c].observed);
  assert.equal(byCodec[c].missing,data.totals[c].missing);
 }
 const byReason=Object.fromEntries(['unsubmitted','ineligible','skipped'].map(k=>[k,
  CODECS.reduce((sum,c)=>sum+participantCounts[c][k],0)]));
 return {schema:'BFL-compact23-recall-missingness-audit/1',
  status:'descriptive-outcome-blind-audit',participantFlow:flow,ineligibilityReasons:reasons,
  byCodec,byPosition:[...positions].sort((a,b)=>a[0]-b[0]).map(([position,counts])=>({
   position,byCodec:Object.fromEntries(CODECS.map(c=>[c,summarizeCounts(counts[c])]))})),
  differentialMissingFraction:byCodec.compact23.missingFraction-byCodec.control24.missingFraction,
  identificationWidth:{width,byReason,byCodecAndReason:participantCounts,
   meaning:'Width of sharp all-assigned contrast interval due solely to missing binary outcomes; equal participant/cohort weighting, not a confidence interval.'},
  warning:'Descriptive aggregate diagnostics only. Differences in missingness do not identify MNAR or establish a codec effect. Reasons reflect scored protocol metadata, not verified causes. Keep local and restricted; small groups can still disclose information. No recruitment, contact or protocol change is authorized.'};
}

// Secondary recovery endpoints: no inferential margin or success declaration.
// Each interval is descriptive or pointwise, not simultaneous across endpoints.
export function analyzeRecallRecoveryEndpoints(key,summary,{alpha=0.05}={}){
 assert.ok(Number.isFinite(alpha)&&alpha>0&&alpha<0.2);
 const metrics=['exactWords','strictRecovery','wordOnlyRecovery','wrongPayloadAccepted'];
 const extra=summary.decoderRoutes==='legacy-and-payload-unique-v1';
 assert.ok(extra||summary.decoderRoutes===undefined,'Unknown decoder route version');
 if(extra)metrics.push('payloadUniqueRecovery','payloadUniqueWrongAccepted');
 else assert.ok(summary.observations.every(r=>!r.result||!['payloadUniqueRecovery','payloadUniqueWrongAccepted','payloadUniqueStatus'].some(k=>k in r.result)),
  'Additional route scores require a declared route version');
 const endpoints={};
 for(const metric of metrics){
  const data=prepareObservedData(key,summary,{requireObservedAnchor:false,metric});
  const byCodec=Object.fromEntries(CODECS.map(c=>{
   const t=data.totals[c];
   const low=mean(data.cohorts.map(({members})=>mean(members.map(p=>
    p.observed[c].reduce((a,b)=>a+b,0)/p.assigned[c]))));
   const high=mean(data.cohorts.map(({members})=>mean(members.map(p=>
    (p.observed[c].reduce((a,b)=>a+b,0)+p.assigned[c]-p.observed[c].length)/p.assigned[c]))));
   return [c,{...t,observedRate:t.observed?t.successes/t.observed:null,
    allAssignedIdentificationInterval:{lower:low,upper:high}}];
  }));
  const lo=byCodec.compact23.allAssignedIdentificationInterval.lower-byCodec.control24.allAssignedIdentificationInterval.upper;
  const hi=byCodec.compact23.allAssignedIdentificationInterval.upper-byCodec.control24.allAssignedIdentificationInterval.lower;
  // Two tails, each alpha/2. Independent bounded cohorts, arbitrary within-cohort dependence.
  const radius=Math.sqrt(2*Math.log(2/alpha)/data.cohorts.length);
  const paired=data.cohorts.map(({members})=>members.filter(p=>p.observed.compact23.length&&p.observed.control24.length)
   .map(p=>mean(p.observed.compact23)-mean(p.observed.control24)));
  const usable=paired.filter(xs=>xs.length).map(mean);
  endpoints[metric]={byCodec,
   eligibleAvailablePairs:{participants:paired.reduce((n,x)=>n+x.length,0),cohorts:usable.length,
    meanDifference:mean(usable)},
   allAssignedContrast:{identificationInterval:{lower:lo,upper:hi,width:hi-lo},
    populationConfidenceInterval:{lower:Math.max(-1,lo-radius),upper:Math.min(1,hi+radius),
     alphaTwoSided:alpha,method:'Two-sided independent-cohort Hoeffding with alpha/2 per tail',
     radius}}};
 }
 const joint=Object.fromEntries(CODECS.map(c=>[c,{observed:0,bothRecover:0,strictOnly:0,normalizedOnly:0,
  neitherRecover:0,exactWordsNeitherRecover:0,nonExactWordsAnyRecovery:0,wrongPayloadAccepted:0,
  wrongPayloadAndAnyCorrectRecovery:0}]));
 for(const row of summary.observations){
  if(!row.eligible||row.result===null)continue;
  const j=joint[row.codec],r=row.result,any=r.strictRecovery||r.wordOnlyRecovery;
  j.observed++;
  j[r.strictRecovery?(r.wordOnlyRecovery?'bothRecover':'strictOnly'):(r.wordOnlyRecovery?'normalizedOnly':'neitherRecover')]++;
  if(r.exactWords&&!any)j.exactWordsNeitherRecover++;
  if(!r.exactWords&&any)j.nonExactWordsAnyRecovery++;
  if(r.wrongPayloadAccepted)j.wrongPayloadAccepted++;
  if(r.wrongPayloadAccepted&&any)j.wrongPayloadAndAnyCorrectRecovery++;
 }
 for(const c of CODECS){
  const j=joint[c];
  assert.equal(j.observed,j.bothRecover+j.strictOnly+j.normalizedOnly+j.neitherRecover);
  assert.equal(j.observed,endpoints.exactWords.byCodec[c].observed);
  assert.equal(j.bothRecover+j.strictOnly,endpoints.strictRecovery.byCodec[c].successes);
  assert.equal(j.bothRecover+j.normalizedOnly,endpoints.wordOnlyRecovery.byCodec[c].successes);
  assert.equal(j.wrongPayloadAccepted,endpoints.wrongPayloadAccepted.byCodec[c].successes);
 }
 const routeComparison=extra?Object.fromEntries(CODECS.map(c=>[c,{
  observed:0,legacyCorrect:0,payloadUniqueCorrect:0,additionalCorrect:0,
  statuses:{invalid:0,'no-valid-payload':0,'unique-payload':0,'payload-ambiguous':0,budget:0}
 }])):null;
 if(extra)for(const row of summary.observations){
  if(row.result===null)continue;
  const r=row.result;
  assert.ok(Object.hasOwn(routeComparison[row.codec].statuses,r.payloadUniqueStatus),'Invalid payload-unique status');
  assert.equal(Number(r.payloadUniqueRecovery)+Number(r.payloadUniqueWrongAccepted),Number(r.payloadUniqueStatus==='unique-payload'),
   'Payload-unique status and scores disagree');
  assert.ok(!r.wordOnlyRecovery||r.payloadUniqueRecovery,'Legacy correct recovery must be preserved');
  if(row.codec==='control24'){
   assert.equal(r.wordOnlyRecovery,r.payloadUniqueRecovery,'Control route must remain unchanged');
   assert.ok(!['payload-ambiguous','budget'].includes(r.payloadUniqueStatus),'Fixed control cannot have mixed-layout ambiguity');
  }
  if(!row.eligible)continue;
  const j=routeComparison[row.codec];
  j.observed++;j.statuses[r.payloadUniqueStatus]++;
  j.legacyCorrect+=Number(r.wordOnlyRecovery);
  j.payloadUniqueCorrect+=Number(r.payloadUniqueRecovery);
  j.additionalCorrect+=Number(r.payloadUniqueRecovery&&!r.wordOnlyRecovery);
  // No legacy route-specific wrong flag in old scores: report new-route
  // wrong acceptance in the endpoint, without inferring incremental errors.
 }
 if(extra)for(const c of CODECS){
  const j=routeComparison[c];
  assert.equal(j.observed,endpoints.payloadUniqueRecovery.byCodec[c].observed);
  assert.equal(j.payloadUniqueCorrect,endpoints.payloadUniqueRecovery.byCodec[c].successes);
  assert.equal(j.payloadUniqueCorrect-j.legacyCorrect,j.additionalCorrect);
  assert.equal(j.observed,Object.values(j.statuses).reduce((a,b)=>a+b,0));
 }
 return {schema:'BFL-compact23-recall-recovery-endpoints/1',status:'secondary-endpoint-descriptive-analysis',
  plannedCohorts:key.cohorts,plannedParticipants:key.slots.length,endpoints,eligibleObservedJointOutcomes:joint,
  ...(extra?{decoderRoutes:summary.decoderRoutes,payloadUniqueRouteComparison:routeComparison}:{}),
  interpretation:{contrast:'Compact23 minus Control24 for every endpoint. Positive wrong-payload acceptance is adverse, not beneficial; legacy and payload-unique wrong-acceptance endpoints are separate.',
   missing:'Unsubmitted, ineligible and skipped outcomes are missing, never silently recoded as failure. Submitted blanks are observed false outcomes.',
   inference:'Sharp intervals bound the realized all-assigned contrast. Population confidence intervals are pointwise per endpoint under independent content cohorts, not simultaneous across endpoints. Available pairs are descriptive and target a different population.',
   recovery:'Strict and normalized words-only recovery are separate routes. A wrong payload accepted by either route can coexist with correct recovery by the other. These counts do not estimate cryptographic false-acceptance probabilities.',
   decision:'No non-inferiority margin, combined decision, endpoint selection, security claim or human-study authorization.'}};
}

function availableItemReference(data,alpha,margin){
 const cohortDeltas=data.cohorts.map(({members})=>{
  const deltas=members.filter(p=>p.observed.compact23.length&&p.observed.control24.length)
   .map(p=>mean(p.observed.compact23)-mean(p.observed.control24));
  return mean(deltas);
 });
 const result=summarizeCohorts(cohortDeltas,alpha);
 return {...result,margin,nonInferiority:result.lowerBound!==null&&result.lowerBound>-margin,
  pairedParticipantsPerCohort:mean(data.cohorts.map(({members})=>
   members.filter(p=>p.observed.compact23.length&&p.observed.control24.length).length))};
}

function imputeGridPoint(data,{commonShift,differentialShift},cfg){
 const rng=rngFor(cfg.seed),qValues=[],withinVariances=[];
 for(let imputation=0;imputation<cfg.imputations;imputation++){
  const cohortDeltas=[];
  for(const cohort of data.cohorts){
   const participantDeltas=[];
   for(const person of cohort.members){
    const scores={};
    for(const codec of CODECS){
     const observed=person.observed[codec],assigned=person.assigned[codec];
     const successes=observed.reduce((a,b)=>a+b,0),missing=assigned-observed.length;
     let imputed=successes;
     if(missing){
      // Draw a leave-one-participant-out cohort-rate posterior so imputation
      // uncertainty includes uncertainty in the estimated missingness model.
      const cohortStats=cohort.statistics[codec];
      let priorObserved=cohortStats.observed-observed.length;
      let priorSuccesses=cohortStats.successes-successes;
      if(priorObserved===0){
       priorObserved=data.totals[codec].observed-cohortStats.observed;
       priorSuccesses=data.totals[codec].successes-cohortStats.successes;
      }
      const cohortRate=betaSample(1+priorSuccesses,1+priorObserved-priorSuccesses,rng);
      const priorRate=(successes+cfg.priorStrength*cohortRate)/(observed.length+cfg.priorStrength);
      const directional=codec==='compact23'?differentialShift/2:-differentialShift/2;
      const pMissing=clamp(priorRate+commonShift+directional,0,1);
      for(let i=0;i<missing;i++)if(rng()<pMissing)imputed++;
     }
     scores[codec]=imputed/assigned;
    }
    participantDeltas.push(scores.compact23-scores.control24);
   }
   cohortDeltas.push(mean(participantDeltas));
  }
  const q=mean(cohortDeltas);
  qValues.push(q);
  withinVariances.push(variance(cohortDeltas,q)/cohortDeltas.length);
 }
 const estimate=mean(qValues),within=mean(withinVariances),between=variance(qValues,estimate);
 const totalVariance=within+(1+1/cfg.imputations)*between;
 const rubinDf=between>0
  ?(cfg.imputations-1)*(1+within/((1+1/cfg.imputations)*between))**2
  :data.cohorts.length-1;
 // Cap Rubin's degrees of freedom at the number of independent cohorts minus one.
 // Flooring is conservative because the shared Student-t helper accepts integer df.
 const df=Math.max(1,Math.min(data.cohorts.length-1,Math.floor(rubinDf)));
 const standardError=Math.sqrt(totalVariance);
 const lowerBound=estimate-studentTQuantile(1-cfg.alpha,df)*standardError;
 return {commonMissingShift:commonShift,differentialMissingShift:differentialShift,
  meanDifference:estimate,standardError,lowerBound,degreesOfFreedom:df,
  withinImputationVariance:within,betweenImputationVariance:between,
  nonInferiority:lowerBound>-cfg.margin};
}

function findTippingPoint(rows,margin){
 const ordered=rows.slice().sort((a,b)=>a.differentialMissingShift-b.differentialMissingShift);
 const zero=ordered.find(x=>Math.abs(x.differentialMissingShift)<1e-12);
 assert.ok(zero,'Differential-shift grid must include zero');
 if(zero.lowerBound===null)return {status:'insufficient_data',commonMissingShift:zero.commonMissingShift};
 if(!zero.nonInferiority)return {status:'not_established_at_reference',commonMissingShift:zero.commonMissingShift,
  referenceLowerBound:zero.lowerBound};
 let lastPassing=zero;
 for(const candidate of ordered.filter(x=>x.differentialMissingShift<0).sort((a,b)=>b.differentialMissingShift-a.differentialMissingShift)){
  if(!candidate.nonInferiority){
   const y0=candidate.lowerBound,y1=lastPassing.lowerBound,target=-margin;
   const interpolated=y1===y0?candidate.differentialMissingShift:
    candidate.differentialMissingShift+(target-y0)*(lastPassing.differentialMissingShift-candidate.differentialMissingShift)/(y1-y0);
   return {status:'crosses_within_grid',commonMissingShift:zero.commonMissingShift,
    lastPassingDifferentialShift:lastPassing.differentialMissingShift,
    firstFailingDifferentialShift:candidate.differentialMissingShift,
    interpolatedTippingPoint:clamp(interpolated,candidate.differentialMissingShift,lastPassing.differentialMissingShift)};
  }
  lastPassing=candidate;
 }
 return {status:'not_tipped_within_tested_range',commonMissingShift:zero.commonMissingShift,
  mostAdverseTestedDifferentialShift:ordered[0].differentialMissingShift,
  lowerBoundAtMostAdverseShift:ordered[0].lowerBound};
}

function analysisConfig(options={}){
 const cfg={margin:0.10,alpha:0.05,imputations:100,seed:20261230,priorStrength:2,
  commonShifts:[-0.30,-0.20,-0.10,0],
  differentialShifts:[-0.50,-0.40,-0.30,-0.20,-0.10,0,0.10,0.20,0.30,0.40,0.50],...options};
 assert.ok(Number.isFinite(cfg.margin)&&cfg.margin>0&&cfg.margin<0.5);
 assert.ok(Number.isFinite(cfg.alpha)&&cfg.alpha>0&&cfg.alpha<0.2);
 assert.ok(Number.isInteger(cfg.imputations)&&cfg.imputations>=20&&cfg.imputations<=2000);
 assert.ok(Number.isInteger(cfg.seed)&&cfg.seed>=0&&cfg.seed<=0xffffffff);
 assert.ok(Number.isFinite(cfg.priorStrength)&&cfg.priorStrength>0&&cfg.priorStrength<=100);
 assert.ok(Array.isArray(cfg.commonShifts)&&cfg.commonShifts.length>0&&cfg.commonShifts.includes(0));
 assert.ok(Array.isArray(cfg.differentialShifts)&&cfg.differentialShifts.length>1&&cfg.differentialShifts.includes(0));
 assert.ok(cfg.commonShifts.every(x=>Number.isFinite(x)&&x>=-1&&x<=1));
 assert.ok(cfg.differentialShifts.every(x=>Number.isFinite(x)&&x>=-1&&x<=1));
 assert.equal(new Set(cfg.commonShifts).size,cfg.commonShifts.length,'Common shifts must be unique');
 assert.equal(new Set(cfg.differentialShifts).size,cfg.differentialShifts.length,'Differential shifts must be unique');
 assert.ok(cfg.differentialShifts.some(x=>x<0),'Differential-shift grid must include an adverse Compact23 scenario');
 return cfg;
}

// Exposes one production imputation cell so calibration exercises the same
// validation, posterior draws, Rubin pooling and confidence bound as the full grid.
export function analyzeRecallTippingPointCell(key,summary,
 {commonShift=0,differentialShift=0}={},options={}){
 const cfg=analysisConfig(options);
 assert.ok(Number.isFinite(commonShift)&&commonShift>=-1&&commonShift<=1);
 assert.ok(Number.isFinite(differentialShift)&&differentialShift>=-1&&differentialShift<=1);
 const data=prepareObservedData(key,summary);
 return imputeGridPoint(data,{commonShift,differentialShift},cfg);
}

export function analyzeRecallTippingPoint(key,summary,options={}){
 const cfg=analysisConfig(options);
 const data=prepareObservedData(key,summary);
 const grid=[];
 for(const commonShift of cfg.commonShifts){
  for(const differentialShift of cfg.differentialShifts){
   grid.push(imputeGridPoint(data,{commonShift,differentialShift},cfg));
  }
 }
 const tippingPoints=cfg.commonShifts.map(commonShift=>
  findTippingPoint(grid.filter(x=>x.commonMissingShift===commonShift),cfg.margin));
 const marReference=grid.find(x=>x.commonMissingShift===0&&x.differentialMissingShift===0);
 const nonPositiveShiftCells=grid.filter(x=>x.commonMissingShift<=0&&x.differentialMissingShift<=0);
 const failingNonPositive=nonPositiveShiftCells.filter(x=>!x.nonInferiority);
 const worstNonPositive=nonPositiveShiftCells.reduce((worst,x)=>!worst||x.lowerBound<worst.lowerBound?x:worst,null);
 const sensitivityDiagnostics={marReferenceSupportsNonInferiority:marReference.nonInferiority,
  testedCells:grid.length,nonPositiveShiftCells:nonPositiveShiftCells.length,
  nonPositiveShiftCellsNotSupportingNonInferiority:failingNonPositive.length,
  anyNonPositiveShiftCellFails:failingNonPositive.length>0,
  worstNonPositiveShiftCell:worstNonPositive?{commonMissingShift:worstNonPositive.commonMissingShift,
   differentialMissingShift:worstNonPositive.differentialMissingShift,
   meanDifference:worstNonPositive.meanDifference,lowerBound:worstNonPositive.lowerBound,
   nonInferiority:worstNonPositive.nonInferiority}:null};
 return {schema:'BFL-compact23-recall-tipping-point/1',
  estimand:'Participant-level difference in mean exact-word recall proportion (Compact23 minus Control24).',
  independentUnit:'Content cohort; the eight participant-level paired contrasts are averaged within each cohort before inference.',
  population:{plannedCohorts:data.key.cohorts,plannedParticipants:data.people.length,
   submittedParticipants:data.people.filter(p=>p.submitted).length,
   eligibleParticipants:data.people.filter(p=>p.eligible).length,
   ineligibleParticipants:data.people.filter(p=>p.submitted&&!p.eligible).length,
   unsubmittedParticipants:data.people.filter(p=>!p.submitted).length},
  outcomes:{exactWordRecall:true,assignedItemsPerCodec:data.totals.compact23.assigned,
   compact23:data.totals.compact23,control24:data.totals.control24,
   globalObservedRates:data.globalRates,
   missingFractionByCodec:Object.fromEntries(CODECS.map(codec=>[codec,
    1-data.totals[codec].observed/data.totals[codec].assigned]))},
  assumptions:{margin:cfg.margin,alphaOneSided:cfg.alpha,imputations:cfg.imputations,seed:cfg.seed,
   cohortPriorStrengthInItems:cfg.priorStrength,
   cohortRatePosterior:'Beta(1+other-participant successes, 1+other-participant failures); if the cohort has no other observed responses, use the other-cohort observations, falling back to Beta(1,1).',
   commonMissingShiftMeaning:'Additive risk-difference shift applied equally to the predicted success probability of missing items in both codecs.',
   differentialMissingShiftMeaning:'Additional Compact23-minus-Control24 risk-difference shift among missing outcomes; half is added to Compact23 and half subtracted from Control24.',
   zeroShift:'Missing outcomes are assumed exchangeable with observed outcomes conditional on this cohort/participant shrinkage model (MAR reference).',
   ineligibleAndUnsubmitted:'All assigned outcomes for ineligible or unsubmitted participants are treated as missing and imputed under the same sensitivity assumptions.',
   inference:'Rubin multiple-imputation combining rules; one-sided Student-t lower bound, with degrees of freedom capped at independent cohorts minus one.'},
  allAssignedBounds:allAssignedBounds(data,cfg),
  availableItemReference:availableItemReference(data,cfg.alpha,cfg.margin),
  marReference,
  sensitivityDiagnostics,
  sensitivityGrid:grid,
  tippingPoints,
  warning:'This is a sensitivity analysis, not a correction for unknown missingness. The cohort-pooled empirical-Bayes shrinkage and additive risk-difference shifts are explicit modelling assumptions; report the full grid and tipping points, not only a favourable cell. Blank submitted responses count as observed failures; skipped, ineligible and unsubmitted outcomes are missing. No human observations are created or inferred.'};
}

function main(){
 const args=process.argv.slice(2),keyPath=args[0],summaryPath=args[1];
 if(!keyPath||!summaryPath)throw Error('Usage: compact23-recall-tipping.mjs STUDY_KEY.json RECALL_SUMMARY.json [--out REPORT.json] [--margin 0.10] [--imputations 100] [--seed 20261230]');
 const value=(name,fallback)=>{const i=args.indexOf(name);return i<0?fallback:Number(args[i+1]);};
 const list=(name,fallback)=>{const i=args.indexOf(name);return i<0?fallback:args[i+1].split(',').map(Number);};
 const keyBytes=readFileSync(keyPath),summaryBytes=readFileSync(summaryPath);
 assert.ok(['--bounds-only','--missingness-audit','--recovery-endpoints'].filter(x=>args.includes(x)).length<=1,'Choose one report mode');
 const report=args.includes('--recovery-endpoints')
  ?analyzeRecallRecoveryEndpoints(JSON.parse(keyBytes),JSON.parse(summaryBytes),{alpha:value('--alpha',0.05)})
  :args.includes('--missingness-audit')
  ?auditRecallMissingness(JSON.parse(keyBytes),JSON.parse(summaryBytes))
  :args.includes('--bounds-only')
  ?analyzeRecallAllAssignedBounds(JSON.parse(keyBytes),JSON.parse(summaryBytes),{margin:value('--margin',0.10),alpha:value('--alpha',0.05)})
  :analyzeRecallTippingPoint(JSON.parse(keyBytes),JSON.parse(summaryBytes),{
  margin:value('--margin',0.10),imputations:value('--imputations',100),seed:value('--seed',20261230),
  priorStrength:value('--prior-strength',2),
  commonShifts:list('--common-shifts',[-0.30,-0.20,-0.10,0]),
  differentialShifts:list('--differential-shifts',[-0.50,-0.40,-0.30,-0.20,-0.10,0,0.10,0.20,0.30,0.40,0.50])
 });
 report.inputSha256={studyKey:createHash('sha256').update(keyBytes).digest('hex'),
  scoredSummary:createHash('sha256').update(summaryBytes).digest('hex')};
 const json=JSON.stringify(report,null,2)+'\\n',out=args.indexOf('--out');
 if(out>=0){assert.ok(args[out+1],'--out requires a path');writeFileSync(args[out+1],json);}
 else process.stdout.write(json);
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href)main();
