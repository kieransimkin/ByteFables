"""Compare complete coherence-transfer publication against independent audit."""
import importlib.util
from pathlib import Path
import sys
spec=importlib.util.spec_from_file_location("audit",Path(__file__).with_name("audit-exposure-coherence-transfer.py"))
a=importlib.util.module_from_spec(spec)
spec.loader.exec_module(a)
r,_=a.read(Path(sys.argv[1]))
d,_=a.read(Path(sys.argv[2]))
a.require(d["schema"]=="BFL-exposure-coherence-transfer-publication/1","ledger schema")
a.require(r["schema"]=="BFL-exposure-coherence-transfer-independent-audit/1","audit schema")
for k in ("reportSha256","sourceReportSha256","sourceAuditReceiptSha256"):
    a.require(r[k]==d["source"][k],"receipt identity")
a.require(r["counts"]==d["counts"],"counts")
a.equal(r["summary"],d["summary"],"publication summary")
print("PASS: complete coherence transfer publication")
