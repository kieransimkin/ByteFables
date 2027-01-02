import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';

const path=new URL('../data/keyword-research/bass-ben-keywordmoves-2027-01-02.json',import.meta.url);
const data=JSON.parse(readFileSync(path,'utf8'));
const catalogue=JSON.parse(readFileSync(new URL('../experiments/mnemonic/bass-ben-official-catalogue-v2.json',import.meta.url),'utf8'));

test('KeywordMoves SEO snapshot preserves the completed native sweep totals',()=>{
 assert.equal(data.schema,'BFL-bass-ben-keywordmoves-research/1');
 assert.equal(data.asOf,'2027-01-02');
 assert.equal(data.status,'report-summary-integrated-raw-exports-pending-transfer');
 assert.equal(data.provenance.producer,'KeywordMoves');
 assert.equal(data.provenance.version,'0.6.4');
 assert.equal(data.provenance.runStatus,'complete');
 assert.equal(data.provenance.planSha256,null);
 assert.ok(data.provenance.planSha256Availability.includes('validated-plan.json'));
 assert.equal(data.execution.explicitTasks,48);
 assert.equal(data.execution.returnedTasks,46);
 assert.equal(data.execution.unavailableTasks,2);
 assert.equal(data.execution.adapterRetries,0);
 assert.equal(data.recordCounts.nativeResultRecords,1506);
 assert.equal(
  data.recordCounts.youtubeSuggestionRows+
  data.recordCounts.wikimediaObservations+
  data.recordCounts.appleGBCatalogueRecords+
  data.recordCounts.historicalObservations,
  1506
 );
 assert.equal(data.recordCounts.youtubeSuggestionRows,586);
 assert.equal(data.recordCounts.youtubeDistinctNormalizedPhrases,520);
 assert.equal(data.recordCounts.literalDossierPhraseCandidates,200);
 assert.equal(data.recordCounts.editorialProposalRows,63);
 assert.equal(data.recordCounts.editorialProposalBreakdown.directOrAdjacent,54);
 assert.equal(data.recordCounts.editorialProposalBreakdown.exclusionExamples,9);
 assert.equal(data.coverage.castNamesInProposalAndSeedPlan,10);
 assert.equal(data.coverage.exactCatalogueRecordings,76);
 assert.equal(data.coverage.songFamilies,36);
 assert.equal(data.coverage.releaseAppearances,94);
});

test('YouTube suggestion classifications reconcile exactly and tiers remain batch-local',()=>{
 const y=data.youtubeProvider;
 assert.equal(y.requestedTasks,34);
 assert.equal(y.returnedTasks,32);
 assert.equal(y.tasksWhereProviderChangedRequestedSeed,21);
 assert.equal(
  Object.values(y.resultDisposition).reduce((a,b)=>a+b,0),
  data.recordCounts.youtubeSuggestionRows
 );
 assert.equal(y.resultDisposition.heldAlteredOrUnclearIntent,475);
 assert.equal(y.resultDisposition.cultureOrVisualContextOnly,97);
 assert.equal(y.resultDisposition.exactSeedEchoes,4);
 assert.equal(y.resultDisposition.listeningCandidatesBeforeManualAssetApproval,10);
 assert.match(y.tierSemantics,/within their exact seed batch/);
 assert.equal(data.currentFreeSourceSuggestions.length,14);
 assert.equal(new Set(data.currentFreeSourceSuggestions.map(x=>x.phrase.toLocaleLowerCase('en-GB'))).size,14);
 assert.equal(data.currentFreeSourceSuggestions.filter(x=>x.classification==='exact-seed-echo').length,4);
 assert.ok(data.currentFreeSourceSuggestions.every(x=>x.searchVolume===null&&x.competition===null));
 assert.ok(data.currentFreeSourceSuggestions.every(x=>x.geography===null));
 assert.ok(data.currentFreeSourceSuggestions.every(x=>x.tierComparability==='same exact seed batch only'));
});

test('the five editorial target phrases are not presented as a volume ranking',()=>{
 const targets=data.priorityTargets;
 assert.match(targets.rankingMeaning,/not a search-volume ranking/);
 assert.equal(targets.items.length,5);
 assert.deepEqual(targets.items.map(x=>x.order),[1,2,3,4,5]);
 assert.deepEqual(targets.items.map(x=>x.phrase),[
  'nursery rhymes dance mix',
  'drum and bass nursery rhymes',
  'kids dance music playlist',
  'family dance music',
  'number songs for kids'
 ]);
 assert.ok(targets.items.every(x=>x.intendedSurface&&x.evidence&&x.limitations.length>0));
 assert.equal(data.secondaryTests.length,2);
});

test('priority targets point only to verified assets and preserve exact genre/playlist caveats',()=>{
 const targets=data.priorityTargets.items;
 assert.equal(targets[0].assetMapping.kind,'collection');
 assert.equal(targets[0].assetMapping.url,'https://kieransimkin.co.uk/bass-ben/');
 assert.equal(targets[1].assetMapping.kind,'genre-matched-mix');
 assert.deepEqual(targets[1].assetMapping.confirmedAssets.map(x=>x.trackId),['can-i-have-a-snack:02']);
 assert.equal(targets[1].assetMapping.confirmedAssets[0].title,'Can I have a snack? (DnB Pop)');
 assert.equal(targets[2].assetMapping.confirmedAssets.length,0);
 assert.match(targets[2].assetMapping.status,/No dedicated listening-playlist URL is verified/);
 assert.equal(targets[3].assetMapping.kind,'home-listening-collection');
 assert.equal(targets[4].assetMapping.kind,'counting-tracks');
 assert.deepEqual(targets[4].assetMapping.confirmedAssets.map(x=>x.trackId),[
  'five-silly-snakes:01',
  'five-little-speckled-frogs:01',
  'five-little-speckled-frogs:02',
  'five-little-speckled-frogs:03',
  'five-little-speckled-frogs:04'
 ]);
 const officialTracks=new Map(catalogue.groups.flatMap(g=>g.tracks.map(t=>[t.id,{...t,pageUrl:g.pageUrl}])));
 for(const target of targets){
  for(const asset of target.assetMapping.confirmedAssets??[]){
   const known=officialTracks.get(asset.trackId);
   assert.ok(known,asset.trackId);
   assert.equal(asset.title,known.title);
   assert.equal(asset.pageUrl,known.pageUrl);
  }
 }
 assert.equal(data.coverage.units.distinction.includes('74 visible track/mix rows'),true);
});

test('Wikimedia, Apple, historical UK and Search Console evidence retain their units and caveats',()=>{
 assert.equal(data.topicalContext.articles.length,12);
 assert.equal(data.topicalContext.period.dailyCoverage,'30/30');
 assert.match(data.topicalContext.metricMeaning,/not search volume/);
 assert.equal(data.appleGBStorefront.sampleRecords,100);
 assert.equal(data.appleGBStorefront.exactArtistNameMatches,17);
 assert.equal(data.appleGBStorefront.matchedKnownReleaseAppearanceIds,17);
 assert.equal(data.appleGBStorefront.otherArtistsExcluded,83);
 assert.equal(data.appleGBStorefront.previewsDownloaded,0);
 assert.equal(data.historicalUKEvidence.rows,648);
 assert.equal(data.historicalUKEvidence.lookups,44);
 assert.equal(data.historicalUKEvidence.familySeedsCovered,36);
 assert.equal(data.existingRegisterObservations.latestEvidenceDate,'2026-12-30');
 assert.equal(data.existingRegisterObservations.rawMetricsPublished,false);
 assert.match(data.existingRegisterObservations.summary,/Exact per-asset values/);
 assert.equal(Object.hasOwn(data.existingRegisterObservations,'items'),false);
 const publicSnapshot=JSON.stringify(data);
 for(const privateMetric of ['5.0%','2.6%','2.0%','1.7%'])assert.equal(publicSnapshot.includes(privateMetric),false);
});

test('SEO, artist terminology and literal mnemonic phrase extraction remain separate',()=>{
 const s=data.separation;
 assert.equal(s.seoTargetResearch.isMnemonicEncodingVocabulary,false);
 assert.equal(s.seoTargetResearch.mayInfluenceGrammarOrDecoder,false);
 assert.equal(s.artistOwnedTerminology.path,'experiments/mnemonic/bass-ben-terminology-v1.json');
 assert.equal(s.artistOwnedTerminology.recordCount,45);
 assert.equal(s.literalDossierVocabulary.exactContiguousPhraseCandidateCount,200);
 assert.equal(s.literalDossierVocabulary.isSearchDemandEvidence,false);
 assert.equal(s.literalDossierVocabulary.isAutomaticallyAdmittedMnemonicVocabulary,false);
 assert.equal(s.literalDossierVocabulary.rawArtifactImported,false);
 assert.match(s.policy,/must never be used as evidence of mnemonic distinctiveness/);
 assert.equal(data.provenance.rawExportsImported,false);
 assert.ok(data.sourceArtifacts.some(x=>x.filename==='research-results.json'&&x.status==='in-media-pack-not-in-repository'));
 assert.ok(data.sourceArtifacts.some(x=>x.filename==='literal-dossier-keywords.json'&&x.status==='private-local-only-do-not-commit'));
 assert.ok(data.limitations.some(x=>x.includes('raw export transfer remains outstanding')));
 assert.equal(data.followUp.duplicateCollectionPipelineRequired,false);
});

test('no new search metadata or encoder vocabulary is claimed as published',()=>{
 assert.ok(data.limitations.some(x=>x.includes('not independently refreshed')));
 assert.ok(data.limitations.some(x=>x.includes('No article, metadata, tags, public campaign or codec vocabulary was changed')));
 assert.equal(data.followUp.keywordmovesIsSingleSourceOfTruth,true);
 assert.equal(data.followUp.duplicateCollectionPipelineRequired,false);
});
