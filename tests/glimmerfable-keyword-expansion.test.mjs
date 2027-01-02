import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';

const read = (p) => readFileSync(new URL(p, import.meta.url), 'utf8');
const data = JSON.parse(read('../data/keyword-research/bass-ben-keyword-opportunities-2027-01-02.json'));
const catalogue = JSON.parse(read('../experiments/mnemonic/bass-ben-official-catalogue-v2.json'));
const csv = read('../data/keyword-research/bass-ben-ranked-opportunities-public-2027-01-02.csv');
const publicReport = read('../docs/keyword-research/bass-ben-target-opportunity-expansion-2027-01-02.md');
const sourceRegister = read('../docs/research-paper/source-register-bass-ben-keyword-expansion-2027-01-02.md');

function parseCsv(text) {
  const rows=[]; let row=[], field='', quoted=false;
  for(let i=0;i<text.length;i++){
    const c=text[i];
    if(quoted){
      if(c==='"'&&text[i+1]==='"'){field+='"';i++;}
      else if(c==='"')quoted=false;
      else field+=c;
    } else if(c==='"') quoted=true;
    else if(c===','){row.push(field);field='';}
    else if(c==='\n'){row.push(field);rows.push(row);row=[];field='';}
    else if(c!=='\r')field+=c;
  }
  if(field.length||row.length){row.push(field);rows.push(row);}
  return rows;
}

test('second-stage KeywordMoves run totals reconcile exactly',()=>{
  assert.equal(data.schema,'BFL-bass-ben-keyword-opportunity-expansion/1');
  assert.equal(data.sourceOfTruth.name,'KeywordMoves');
  assert.equal(data.sourceOfTruth.version,'0.6.4');
  assert.equal(data.researchRun.explicitSeeds,24);
  assert.equal(data.researchRun.previousSeedDuplicates,0);
  assert.equal(data.researchRun.returnedTasks,19);
  assert.equal(data.researchRun.unavailableTasks,5);
  assert.equal(data.researchRun.returnedRows,260);
  assert.equal(data.researchRun.distinctNormalizedPhrases,248);
  assert.equal(data.researchRun.returnedTasksRetainingExactEffectiveSeed,15);
  assert.equal(data.researchRun.returnedTasksWithTransformedSeed,4);
  assert.equal(Object.values(data.researchRun.rowDisposition).reduce((a,b)=>a+b,0),260);
  assert.equal(data.researchRun.rowDisposition.reviewedExpansions,15);
  assert.equal(data.researchRun.rowDisposition.reviewedEchoes,6);
  assert.equal(data.researchRun.shortlistCandidates,9);
  assert.equal(data.researchRun.shortlistGroups,9);
  assert.equal(data.researchRun.requestReceipts,38);
  assert.equal(data.researchRun.maximumPlannedRequests,48);
  assert.equal(data.researchRun.retries,0);
  assert.equal(data.researchRun.paidRequests,0);
  assert.equal(data.researchRun.providerSubstitution,false);
  assert.equal(data.researchRun.unavailableSeeds.length,5);
});

test('all 16 editorial targets and nine native shortlist candidates are retained',()=>{
  assert.equal(data.priorityTargets.length,16);
  assert.deepEqual(data.priorityTargets.map(x=>x.rank),Array.from({length:16},(_,i)=>i+1));
  assert.equal(new Set(data.priorityTargets.map(x=>x.keyword.toLowerCase())).size,16);
  assert.equal(data.nineNativeCandidates.length,9);
  assert.equal(new Set(data.nineNativeCandidates.map(x=>x.keyword.toLowerCase())).size,9);
  assert.ok(data.priorityTargets.every(x=>x.destination&&x.confidence&&x.evidence&&x.fit&&x.exampleTitle&&x.measurement));
  assert.ok(data.priorityTargets.every(x=>x.exampleTitle));
  assert.equal(data.priorityTargets[6].keyword,'wind the bobbin up remix');
  assert.match(data.priorityTargets[6].assets[0].status,/not reconciled/);
  assert.equal(data.priorityTargets[8].assets.length,0);
});

test('all asserted track mappings exist in the current official catalogue',()=>{
  const known=new Map(catalogue.groups.flatMap(g=>g.tracks.map(t=>[t.id,{...t,url:g.pageUrl}])));
  const refs=data.priorityTargets.flatMap(t=>t.assets.filter(a=>a.trackId));
  assert.ok(refs.length>=15);
  for(const a of refs){
    const actual=known.get(a.trackId);
    assert.ok(actual,'unknown track id '+a.trackId);
    assert.equal(actual.title,a.title,'title mismatch for '+a.trackId);
    assert.equal(actual.url,a.url,'page mismatch for '+a.trackId);
  }
  assert.equal(data.catalogueReconciliation.keywordMovesReportedRecordingIdentities,76);
  assert.equal(data.catalogueReconciliation.byteFablesPublicCatalogueSnapshot.visibleTrackRows,74);
  assert.equal(data.catalogueReconciliation.status,'not fully reconciled');
});

test('historical provider bands and suggestion tiers retain their separate meanings',()=>{
  assert.equal(data.supportingEvidence.historicalAhrefsUKGoogle.observedAt,'2026-11-11');
  assert.equal(data.supportingEvidence.historicalAhrefsUKGoogle.bands.length,11);
  assert.match(data.supportingEvidence.historicalAhrefsUKGoogle.caveat,/not exact or current volumes/);
  assert.equal(data.supportingEvidence.suggestionProvider.geography,'unknown');
  assert.match(data.supportingEvidence.suggestionProvider.tierMeaning,/within its exact seed batch/);
  assert.equal(data.supportingEvidence.firstPartyAnalytics.rawMetricsPublished,false);
});

test('public CSV is a complete sanitised version of the 16-row editorial ranking',()=>{
  const rows=parseCsv(csv);
  assert.equal(rows.length,17);
  assert.equal(rows[0].length,11);
  assert.ok(rows.slice(1).every(r=>r.length===11));
  assert.deepEqual(rows.slice(1).map(r=>Number(r[0])),Array.from({length:16},(_,i)=>i+1));
  assert.ok(!csv.includes('1 impression, 0 clicks'));
  assert.ok(!csv.includes('5.0%'));
  assert.ok(!csv.includes('2.6%'));
  assert.ok(!csv.includes('pnqB2824IO0'));
  assert.ok(!csv.includes('kEO9onnn04o'));
  assert.ok(!csv.includes('39HztNf-GV4'));
  assert.ok(!csv.includes('Mw6r-RDEU4Q'));
  const publicDigest=JSON.stringify(data)+csv+publicReport+sourceRegister;
  for(const privateMetric of ['1 click/26 property impressions','13 UK impressions','position 6.0','position 9.0','position 23.0','5.0%','2.6%','2.0%','1.7%','pnqB2824IO0','kEO9onnn04o','39HztNf-GV4','Mw6r-RDEU4Q'])assert.equal(publicDigest.includes(privateMetric),false);
});

test('raw first-party analytics and native source exports are not represented as public data',()=>{
  assert.equal(data.provenance.rawNativeExportsImported,false);
  assert.match(data.provenance.rawNativeExportsNote,/not among the two uploaded files/);
  assert.equal(data.provenance.publicationTreatment.includes('Do not publish raw first-party analytics'),true);
  assert.equal(data.provenance.privateEvidenceWithheld.length,5);
  assert.match(data.provenance.publicAggregateFirstPartySummary,/do not establish growth, conversion/);
  assert.equal(data.supportingEvidence.firstPartyAnalytics.rawMetricsPublished,false);
  assert.equal(data.integrationBoundaries.noPublicWebsiteEdits,true);
  assert.equal(data.integrationBoundaries.noPlaylistPublished,true);
  assert.equal(data.integrationBoundaries.noVideoMetadataChanged,true);
  assert.equal(data.integrationBoundaries.noEncoderOrGrammarChanged,true);
});

test('SEO opportunities remain outside GlimmerFable lexical and grammar admission',()=>{
  assert.match(data.integrationBoundaries.mnemonicAdmission,/not evidence of lexical distinctiveness/);
  assert.equal(data.sourceOfTruth.duplicateCollectionPipelineRequired,false);
  assert.equal(data.measurementProtocol.durationDays,28);
  assert.equal(data.measurementProtocol.playlists.includes('actual curated, playable playlist'),true);
  assert.match(data.measurementProtocol.attribution,/Do not infer/);
});
