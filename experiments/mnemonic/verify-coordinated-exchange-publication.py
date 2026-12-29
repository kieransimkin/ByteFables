"""Verify the publication against the independent audit and activation receipt."""
import importlib.util
from pathlib import Path
import sys
spec=importlib.util.spec_from_file_location("audit",Path(__file__).with_name("audit-coordinated-exchange.py"))
a=importlib.util.module_from_spec(spec)
spec.loader.exec_module(a)
original,replay,receipt_path,activation_path,ledger_path=map(Path,sys.argv[1:])
ledger,_=a.read(ledger_path)
receipt,_=a.read(receipt_path)
activation,_=a.read(activation_path)
report,sha=a.read(original/"report.json",ledger["source"]["reportSha256"])
a.require(receipt["reportSha256"]==activation["reportSha256"]==sha,"source")
a.require(activation["auditReceiptSha256"]==a.sha(receipt_path.read_bytes()),"audit receipt binding")
files={p.name:a.sha(p.read_bytes()) for p in original.iterdir()}
a.require(files==receipt["files"]=={p.name:a.sha(p.read_bytes()) for p in replay.iterdir()},"exact replay members")
counts=dict(receipt["counts"],identicalArtifactMembers=len(files),uniqueCandidateGenomes=sum(k.endswith(".genome.json") for k in files),sharedChanged=0,sharedUnchangedNonzero=0,nativeChanged=0)
for row in ledger["arms"]:
    k,arm,w=str(row["strength"]),row["arm"],str(row["width"])
    r=receipt["summary"][k]["byArm"][arm]
    g=activation["summary"][k]["byArm"][arm][w]
    a.equal(row["qualified"],r["qualified"]);a.equal(row["rejected"],r["rejected"])
    for key in ("nativeDelta","sharedDelta","nativeDistance","sharedDistance","coherenceDelta"):
        a.equal(row[key],r["byWidth"][w][key],key)
    for key in ("meanFullRankExposure","expectedHitsUnderUniformFullRank"):
        a.equal(row[key],g[key],key)
    a.equal(row["n"],g["shared"]["n"]);a.equal(row["sharedHits"],g["shared"]["strata"]["changed"]["n"])
    a.equal(row["nativeChanged"],g["native"]["strata"]["changed"]["n"])
    a.equal(row["sharedStrata"],g["shared"]["strata"],"activation strata")
    counts["sharedChanged"]+=row["sharedHits"]
    counts["nativeChanged"]+=row["nativeChanged"]
    counts["sharedUnchangedNonzero"]+=row["sharedStrata"]["unchanged"]["nonzero"]
a.equal(counts,ledger["counts"])
a.require([(r["strength"],r["arm"],r["width"]) for r in ledger["arms"]]==[(k,arm,w) for k in a.STRENGTHS for arm in a.ARMS for w in a.WIDTHS],"arm coverage")
a.require([(r["strength"],r["width"]) for r in ledger["pairs"]]==[(k,w) for k in a.STRENGTHS for w in a.WIDTHS],"pair coverage")
for row in ledger["pairs"]:
    k,w=str(row["strength"]),str(row["width"])
    g=activation["summary"][k]["paired"][w]
    for key in ("qualifiedPairs","n","sameCandidatePairs","strata"):
        a.equal(row[key],g[key],key)
    a.equal(row["sharedDifference"],g["meanDifference"])
    a.equal(row["nativeDifference"],receipt["summary"][k]["paired"][w]["semanticMinusRandomNative"])
print("PASS: audited coordinated-exchange publication and byte-identical replay")
