"""Compare publication ledger with independently verified transfer receipt."""
import importlib.util
from pathlib import Path
import sys
spec=importlib.util.spec_from_file_location("transfer_audit",Path(__file__).with_name("audit-coordinated-full-pool-transfer.py"))
a=importlib.util.module_from_spec(spec)
spec.loader.exec_module(a)
receipt,_=a.read(Path(sys.argv[1]))
ledger,_=a.read(Path(sys.argv[2]))
a.require(ledger["schema"]=="BFL-coordinated-full-pool-publication/1","ledger schema")
a.require(receipt["schema"]=="BFL-coordinated-full-pool-independent-audit/1","audit schema")
for k in ("reportSha256","sourceReportSha256","sourceAuditReceiptSha256"):
    a.require(receipt[k]==ledger["source"][k],"receipt identity")
a.require(receipt["counts"]==ledger["counts"],"counts")
a.equal(receipt["summary"],ledger["summary"],"all published correlations and summaries")
print("PASS: full-pool publication agrees with independent audit")
