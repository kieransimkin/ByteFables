"""Check the published compact ledger against the independently recomputed audit."""
import json
import sys
from pathlib import Path
import importlib.util

p=Path(__file__).with_name("audit-full-pool-transfer.py")
spec=importlib.util.spec_from_file_location("audit",p)
audit=importlib.util.module_from_spec(spec)
spec.loader.exec_module(audit)
root=Path(__file__).resolve().parents[2]/"docs/research-paper"
ledger=json.loads((root/"full-pool-transfer-results-v1.json").read_text())
raw=Path(sys.argv[1])
report,_=audit.read_json(raw,ledger["source"]["reportSha256"])
receipt=json.loads(Path(sys.argv[2]).read_text())
audit.require(receipt["schema"]=="BFL-full-pool-independent-audit/1","audit schema")
audit.require(receipt["reportSha256"]==ledger["source"]["reportSha256"],"report receipt")
audit.require(receipt["sourceReportSha256"]==ledger["source"]["originalReportSha256"],"source receipt")
audit.equal(ledger["fixtureSha256"],report["fixtureSha256"])
audit.equal(receipt["files"],report["files"])
for k in ("counts","groups"):
    audit.equal(ledger[k],receipt[k],k)
    audit.equal(ledger[k],report[k],k)
print("Published full-pool ledger matches audited raw observations.")
