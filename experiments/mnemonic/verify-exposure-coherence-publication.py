"""Verify complete coherence-guard publication against independent audit."""
import importlib.util
from pathlib import Path
import sys
spec=importlib.util.spec_from_file_location("audit",Path(__file__).with_name("audit-exposure-coherence-guard.py"))
a=importlib.util.module_from_spec(spec)
spec.loader.exec_module(a)
r,_=a.read(Path(sys.argv[1]))
d,_=a.read(Path(sys.argv[2]))
a.require(d["schema"]=="BFL-exposure-coherence-publication/1","ledger schema")
a.require(r["schema"]=="BFL-exposure-coherence-independent-audit/1","audit schema")
a.require(r["reportSha256"]==d["source"]["reportSha256"],"report digest")
a.require(r["counts"]==d["counts"],"counts")
a.require(r["fixtureCount"]==d["fixtureCount"] and len(r["files"])==d["memberCount"],"fixture/member coverage")
a.equal(r["summary"],d["summary"],"publication summary")
print("PASS: coherence-guard publication agrees with independent audit")
