"""Verify the publication against independently audited cross-score observations."""
import importlib.util
import json
from pathlib import Path
import sys

p = Path(__file__).with_name("audit-semantic-context.py")
spec = importlib.util.spec_from_file_location("context_audit",p)
audit = importlib.util.module_from_spec(spec)
spec.loader.exec_module(audit)
root = Path(__file__).resolve().parents[2]/"docs/research-paper"
ledger = json.loads((root/"semantic-context-results-v1.json").read_text())
artifact = Path(sys.argv[1])
report,_ = audit.read_json(artifact/"report.json",ledger["source"]["reportSha256"])
receipt = json.loads(Path(sys.argv[2]).read_text())
audit.require(receipt["schema"]=="BFL-semantic-context-independent-audit/1","audit schema")
audit.require(receipt["reportSha256"]==ledger["source"]["reportSha256"],"audit report receipt")
audit.require(receipt["sourceReportSha256"]==ledger["source"]["originalReportSha256"],"original receipt")
for k in ("counts","fixtureSha256","byWidth"):
    audit.equal(ledger[k],receipt[k],k)
    audit.equal(ledger[k],report[k],k)
audit.equal(receipt["files"],report["files"])
n = same = 0
for name,sha in receipt["files"].items():
    shard,_ = audit.read_json(artifact/"shards"/name,sha)
    for c in shard["candidates"]:
        for rows in c["panels"].values():
            for r in rows:
                n += 1
                same += r["rr"]==r["rc"] and r["cr"]==r["cc"]
audit.equal(ledger["exactCrossScoreEquality"],dict(pairs=n,allEightFieldsEqualForBothTexts=same))
print("Semantic context publication matches audited observations.")
