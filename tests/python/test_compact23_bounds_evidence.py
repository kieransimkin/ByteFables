"""Synthetic fixtures for the fail-closed bounds evidence reader."""
import copy
import io
import json
from pathlib import Path
import sys
import tempfile
import unittest
import zipfile

sys.path.insert(0,str(Path(__file__).resolve().parents[2]/"experiments/mnemonic"))
import compact23_bounds_evidence as e


def rate(events,n):
    return {"events":events,"replications":n,"rate":events/n,"monteCarlo95":list(e.wilson(events/n,n))}


def report(c,cfg):
    n=cfg["replications"]
    exact=cfg["model"]=="exact-additive-v1"
    rows=[]
    for margin in cfg["margins"]:
        for scenario in e.SCENARIOS:
            conditions=[]
            for kind,target in (("boundary",-margin),("interior",-margin/2),("no-loss",0)):
                m={"declaration":rate(0,n),"coverageOfNominalGeneratingParameter":rate(n,n),
                   "coverageOfFiniteCohortExpectedContrast":rate(n,n),
                   "meanLowerConfidenceBound":-.4,"meanConfidencePenalty":.4}
                if exact:m["coverageOfExactPopulationContrast"]=rate(n,n)
                v={"kind":kind,"nominalDifference":target,"identificationInterval":{
                    "meanLower":0,"meanUpper":0,"meanWidth":0,"meanRealizedTruth":0,
                    "meanFiniteExpectedContrast":target,"realizedTruthContainment":rate(n,n)},
                   "methods":{k:copy.deepcopy(m) for k in e.METHODS}}
                if exact:v["exactPopulationDifference"]=target
                conditions.append(v)
            rows.append({"cohorts":c,"plannedParticipants":8*c,"margin":margin,"scenario":scenario,"conditions":conditions})
    return {"schema":"BFL-compact23-all-assigned-bounds-calibration/1","status":"synthetic-exploratory-calibration",
            "settings":{"cohortCounts":[c],"margins":cfg["margins"],"replications":n,"seed":cfg["seeds"][c],
                        "alpha":.05,"baseRate":.6,"scenarioIds":list(e.SCENARIOS),"truthModel":cfg["model"]},"results":rows}


class BoundsEvidenceTests(unittest.TestCase):
    def test_complete_archive_and_bad_receipts(self):
        for workflow,cfg in e.CONFIG.items():
            with tempfile.TemporaryDirectory() as tmp:
                p=Path(tmp)
                run={"path":workflow,"status":"completed","conclusion":"success","id":42,
                     "head_sha":"a"*40,"head_repository":{"full_name":e.REPO}}
                rows=[]
                for c in cfg["seeds"]:
                    buf=io.BytesIO()
                    with zipfile.ZipFile(buf,"w") as z:z.writestr(cfg["filename"],json.dumps(report(c,cfg)))
                    raw=buf.getvalue()
                    (p/f"{c}.zip").write_bytes(raw)
                    rows.append({"id":c,"name":cfg["prefix"]+str(c),"expired":False,
                                 "workflow_run":{"id":42},"digest":e.digest(raw),"size_in_bytes":len(raw)})
                listing={"total_count":2,"artifacts":rows}
                e.build(run,listing,p,p/"a")
                e.build(run,listing,p,p/"b")
                self.assertEqual((p/"a/compact23-bounds-evidence.zip").read_bytes(),
                                 (p/"b/compact23-bounds-evidence.zip").read_bytes())
                self.assertIn(cfg["model"],(p/"a/bounds-results.md").read_text())
                bad=copy.deepcopy(listing);bad["artifacts"][0]["digest"]="sha256:"+"0"*64
                with self.assertRaises(ValueError):e.build(run,bad,p,p/"bad")
                with self.assertRaises(ValueError):e.receipts(run,{"total_count":1,"artifacts":rows[:1]})

    def test_reject_inconsistent_results(self):
        for cfg in e.CONFIG.values():
            for change in ("missing","rate","truth","model"):
                r=report(48,cfg)
                v=r["results"][0]["conditions"][0]
                if change=="missing":r["results"].pop()
                elif change=="rate":v["methods"]["kl"]["declaration"]["rate"]=.25
                elif change=="truth":v["identificationInterval"]["realizedTruthContainment"]=rate(0,cfg["replications"])
                else:r["settings"]["truthModel"]="other"
                with self.assertRaises(ValueError):e.validate_report(r,48,cfg)

    def test_legacy_clipped_report_without_model_field(self):
        cfg=next(iter(e.CONFIG.values()))
        r=report(48,cfg)
        del r["settings"]["truthModel"]
        e.validate_report(r,48,cfg)


if __name__=="__main__":unittest.main()
