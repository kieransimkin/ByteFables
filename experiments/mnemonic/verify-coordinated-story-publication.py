"""Check compact publication ledger against full independent source audit."""
import json
from pathlib import Path
import sys
from math import isclose
report_path,audit_path,ledger_path=map(Path,sys.argv[1:])
r=json.loads(report_path.read_text());a=json.loads(audit_path.read_text());d=json.loads(ledger_path.read_text())
assert a["reportSha256"]==d["source"]["reportSha256"]
assert a["schema"]=="BFL-coordinated-story-selection-independent-audit/1"
for k,v in a["counts"].items():
    if k in d["counts"]: assert d["counts"][k]==v,(k,v)
assert d["counts"]["artifactMembers"]==len(a["files"])+1
selected={(x["seed"],x["strength"],v["id"]) for x in r["rows"] if x["status"]=="proposed" for v in x["attempts"].values() if v["status"]=="qualified"}
assert len(selected)==d["counts"]["selectedProposalIdentities"]
assert a["counts"]["distinctQualifiedGenomes"]-len(selected)==d["counts"]["unselectedProposalIdentities"]
arms=["random","local","shared-story","native-story","native-retain"]
assert [(x["strength"],x["arm"]) for x in d["arms"]]==[(k,b) for k in (64,256) for b in arms]
for x in d["arms"]:
    g=a["summary"][str(x["strength"])]["byArm"][x["arm"]]
    assert g["bothWidthsPositive"]==x["bothWidthsPositive"] and g["retained"]==x["retained"]
    assert all(isclose(g["byWidth"][w]["nativeDelta"],v,abs_tol=1e-14) for w,v in zip(("32","33"),x["nativeDelta"]))
assert len(d["contrasts"])==10
assert len({(x["strength"],x["contrast"]) for x in d["contrasts"]})==10
for x in d["contrasts"]:
    g=a["summary"][str(x["strength"])]["contrasts"][x["contrast"]]
    assert all(isclose(g[w]["meanDelta"],v,abs_tol=1e-14) for w,v in zip(("32","33"),x["nativeDelta"]))
print("PASS: publication summary matches independent source audit")
