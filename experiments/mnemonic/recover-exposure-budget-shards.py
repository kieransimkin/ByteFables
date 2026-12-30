"""Download and validate the original successful shards, without rescoring."""
import hashlib
import json
import os
from pathlib import Path
import subprocess
import sys
import zipfile

ledger=json.loads(Path(sys.argv[1]).read_text())
root=Path(sys.argv[2])
root.mkdir()
assert ledger["schema"]=="BFL-exposure-budget-shard-recovery/1"
assert [a["name"] for a in ledger["artifacts"]]==[f"seed-{s}" for s in range(1296452609,1296452617)]
assert len({a["id"] for a in ledger["artifacts"]})==8
repo=os.environ["GITHUB_REPOSITORY"]
for a in ledger["artifacts"]:
    archive=root.parent/(a["name"]+".zip")
    # gh handles the authenticated GitHub request and signed archive redirect.
    with archive.open("xb") as out:
        subprocess.run(["gh","api",f"repos/{repo}/actions/artifacts/{a['id']}/zip"],stdout=out,check=True)
    assert archive.stat().st_size==a["size"],"archive size mismatch"
    assert hashlib.file_digest(archive.open("rb"),"sha256").hexdigest()==a["sha256"],"archive digest mismatch"
    folder=root/a["name"]
    folder.mkdir()
    with zipfile.ZipFile(archive) as z:
        names=z.namelist()
        assert len(names)==len(set(names)) and {"report.json","lock.json"}<=set(names),"archive membership"
        for name in names:
            assert name in ("report.json","lock.json") or (len(name)==76 and name.endswith(".genome.json") and all(c in "0123456789abcdef" for c in name[:64])),"unexpected archive member"
            assert "/" not in name and "\\" not in name
            with z.open(name) as src,(folder/name).open("xb") as dst:
                import shutil
                shutil.copyfileobj(src,dst)
    archive.unlink()
    print("Verified original archive",a["name"],a["sha256"],flush=True)
