"""Compare complete hierarchical publication ledger to independent audit."""
import importlib.util
from pathlib import Path
import sys
spec=importlib.util.spec_from_file_location("hierarchy",Path(__file__).with_name("audit-hierarchical-selection.py"))
a=importlib.util.module_from_spec(spec)
spec.loader.exec_module(a)
receipt,_=a.read(Path(sys.argv[1]))
ledger,_=a.read(Path(sys.argv[2]))
a.require(ledger["schema"]=="BFL-hierarchical-selection-publication/1","ledger schema")
a.require(receipt["schema"]=="BFL-hierarchical-selection-independent-audit/1","receipt schema")
a.require(receipt["reportSha256"]==ledger["source"]["reportSha256"],"report digest")
a.require(receipt["counts"]==ledger["counts"],"counts")
a.require(receipt["fixtureCount"]==ledger["fixtureCount"] and len(receipt["files"])==ledger["memberCount"],"fixture/member coverage")
a.equal(receipt["summary"],ledger["summary"],"published summary")
print("PASS: complete hierarchical publication agrees with independent structural audit")
