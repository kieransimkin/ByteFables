"""Verify publication against independently audited raw scores and policy replay."""
import importlib.util
import json
from pathlib import Path
import sys

p=Path(__file__).with_name("audit-shared-rank-fitness.py")
spec=importlib.util.spec_from_file_location("shared_audit",p)
a=importlib.util.module_from_spec(spec)
spec.loader.exec_module(a)
root=Path(__file__).resolve().parents[2]/"docs/research-paper"
ledger=json.loads((root/"shared-rank-results-v1.json").read_text())
artifact=Path(sys.argv[1])
report,_=a.read_json(artifact/"report.json",ledger["source"]["reportSha256"])
receipt=json.loads(Path(sys.argv[2]).read_text())
policy=json.loads(Path(sys.argv[3]).read_text())
lock,lock_sha=a.read_json(Path(sys.argv[4]))
a.require(receipt["schema"]=="BFL-shared-rank-independent-audit/1","audit schema")
a.require(receipt["reportSha256"]==ledger["source"]["reportSha256"] and receipt["sourceReportSha256"]==ledger["source"]["originalReportSha256"],"receipt identity")
for k in ("counts","fixtureSha256","tagSha256","byWidth"):
    a.equal(ledger[k],receipt[k],k)
    a.equal(ledger[k],report[k],k)
a.equal(receipt["files"],report["files"])
native=shared=0
for name,sha in receipt["files"].items():
    shard,_=a.read_json(artifact/"shards"/name,sha)
    for c in shard["candidates"]:
        for obs in c["panels"].values():
            for r in obs:
                native += r["nativeDistance"]>0
                shared += r["sharedDistance"]==0 and r["sharedReference"]==r["sharedCandidate"]
a.equal(ledger["exactObservations"],dict(nativeChanged=native,sharedTextAndScoreIdentical=shared))
a.require(policy["schema"]==lock["schema"]=="BFL-shared-rank-selection/1","policy schema")
a.require(policy["sourceReportSha256"]==lock["sourceReportSha256"]==receipt["reportSha256"],"policy source")
a.require(policy["selectionLockSha256"]==lock_sha and policy["referenceId"]==lock["referenceId"],"policy lock receipt")
a.equal(ledger["policies"]["byArm"],policy["byArm"],"byArm")
contr={k:{w:{q:v for q,v in x.items() if q!="pairs"} for w,x in d.items()} for k,d in policy["contrasts"].items()}
a.equal(ledger["policies"]["contrasts"],contr,"contrasts")
obs=policy["observations"]
a.require(len(obs)==len(lock["locks"])==8,"policy seeds")
for r,l in zip(obs,lock["locks"]):
    a.require(r["seed"]==l["seed"] and {k:v["id"] for k,v in r["arms"].items()}==l["choices"],"locked choices")
a.equal(ledger["policies"]["opportunities"],sum(len(r["arms"]) for r in obs))
a.equal(ledger["policies"]["exactChoices"],dict(
    sharedMaximinEqualsRandom=sum(r["arms"]["shared-maximin"]["id"]==r["arms"]["random"]["id"] for r in obs),
    nativeRetainEqualsNativeMaximin=sum(r["arms"]["native-retain"]["id"]==r["arms"]["native-maximin"]["id"] for r in obs),
    sharedRetainIncumbent=sum(r["arms"]["shared-retain"]["id"]==policy["referenceId"] for r in obs)))
print("Shared-rank publication matches raw audit and locked policy replay.")
