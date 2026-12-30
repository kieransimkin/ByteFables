import importlib.util
from copy import deepcopy
import json
from pathlib import Path
import tempfile
import unittest

path = Path(__file__).resolve().parents[1]/"experiments/mnemonic/audit-objective-aggregation.py"
spec = importlib.util.spec_from_file_location("audit",path)
b = importlib.util.module_from_spec(spec)
spec.loader.exec_module(b)


def row(ident,c,a,d):
    return {"id":ident,"status":"qualified","development":{
        p:{w:{"coherent":c[i*2+j],"absurd":a[i*2+j],"diligent":d[i*2+j]}
           for j,w in enumerate(b.WIDTHS)} for i,p in enumerate(b.DEV)}}


def arm(id):
    return next(a for a in b.ARMS if a["id"]==id)


def write(path,obj):
    raw=json.dumps(obj).encode()
    path.write_bytes(raw)
    return b.sha(raw)


def synthetic_artifact(directory):
    # Deliberately synthetic stored evidence; not a real construction certificate.
    g={"synthetic":True}
    ident=b.sha(b.canonical(g))
    write(directory/(ident+".genome.json"),g)
    ref=row(ident,[.5]*4,[.5]*4,[.5]*4)
    ref["certificate"]={"status":"construction-verified","checksumBits":32,
        "scheme":"test-only","sizes":[{**r,"capacity":"test"} for r in b._prev.CAPS]}
    ref["validation"]={"tests":16,"mutations":1,"mutationAccepts":0}
    scores=dict.fromkeys(b.METRICS,.5)
    quality={p:{"rows":{w:[{"storySha256":"a"*64,"scores":dict(scores)} for _ in range(8)]
                        for w in b.WIDTHS},"means":{w:dict(scores) for w in b.WIDTHS}} for p in b.HELD}
    runs=[]
    for seed in b.SEEDS:
        lock={"schema":b.DOMAIN,"seed":seed,"reference":ref,
            "gateFixtureSha256":b.sha(b.canonical(b._prev.base_fixtures()+b.fixtures(seed,"gate"))),
            "developmentFixtureSha256":{p:b.sha(b.canonical(b.fixtures(seed,p))) for p in b.DEV},"arms":[]}
        held=[]
        for a in b.ARMS:
            history=[]
            for generation in (1,2):
                attempts=[]
                for slot in (0,1):
                    rng=int(b.sha(f"{b.DOMAIN}:{seed}:{generation}:{slot}:rng".encode())[:8],16)
                    attempts.append({"slot":slot,"id":ident,"status":"no-op","reason":None,
                        "proposal":{"parentId":ident,"rngSeed":rng,"edit":None,
                                    "proposal":{"status":"no-eligible-pair","eligiblePairs":0}}})
                history.append({"generation":generation,"parentId":ident,"attempts":attempts,
                    "selectedId":ident,"objective":b.objective(ref,ref,a)})
            lock["arms"].append({"arm":a,"history":history,"finalId":ident})
            held.append({"arm":a,"id":ident,"referenceRetained":True,"quality":quality,
                "delta":{p:{w:dict.fromkeys(b.METRICS,0) for w in b.WIDTHS} for p in b.HELD}})
        runs.append({"seed":seed,"lockSha256":write(directory/f"lock-{seed}.json",lock),
            "assessmentFixtureSha256":{p:b.sha(b.canonical(b.fixtures(seed,p))) for p in b.HELD},
            "baseline":quality,"arms":held})
    report={"schema":b.DOMAIN,"config":{"seeds":list(b.SEEDS),"arms":b.ARMS,"generations":2,
        "proposals":2,"counts":b.COUNTS,"maxTargetLoss":.02},
        "source":{"caps":b._prev.CAPS,"referenceId":ident},"runs":runs,
        "summary":b.summarize(runs),"selectedModel":None,"admittedSources":0,"humanMemorabilityMeasured":False}
    return report,write(directory/"report.json",report)


class AuditTests(unittest.TestCase):
    def test_policy_replay(self):
        ref=row("ref",[.5]*4,[.5]*4,[.5]*4)
        varied=row("varied",[.49]*4,[.49,.54,.54,.54],[.5]*4)
        self.assertEqual(b.select([ref,varied],ref,arm("absurd-bounded-mean"))["id"],"varied")
        for name in ("absurd-bounded-worst","absurd-strict-mean","absurd-strict-worst"):
            self.assertEqual(b.select([ref,varied],ref,arm(name))["id"],"ref")
        bad=row("bad",[.5]*4,[.47,.9,.9,.9],[.5]*4)
        self.assertFalse(b.objective(bad,ref,arm("absurd-bounded-mean"))["eligible"])

    def test_reciprocal_identity(self):
        parent={"resources":{"sentences":[{"graph":{"nodes":{
            "a":{"edges":[{"to":"c","words":["one","two","red"]}]},
            "b":{"edges":[{"to":"c","words":["one","two","blue"]}]}}}}]}}
        receipt={"proposal":{"status":"proposed","samples":[{"x":"red","y":"blue"}]*16,
                             "selectedIndex":0,"randomIndex":0,"shared":2,"union":4},
                 "edit":{"changedRanks":2,"to":"c","shared":2,"union":4,"edges":[
                    {"sentence":0,"node":"a","index":0,"rank":2,"before":"red","after":"blue","words":3},
                    {"sentence":0,"node":"b","index":0,"rank":2,"before":"blue","after":"red","words":3}]}}
        candidate=deepcopy(parent)
        nodes=candidate["resources"]["sentences"][0]["graph"]["nodes"]
        nodes["a"]["edges"][0]["words"][2]="blue"
        nodes["b"]["edges"][0]["words"][2]="red"
        b.check_edit(parent,receipt,b.sha(b.canonical(candidate)))
        with self.assertRaises(ValueError):
            b.check_edit(parent,receipt,"0"*64)
        receipt["edit"]["union"]=5
        with self.assertRaises(ValueError):
            b.check_edit(parent,receipt,b.sha(b.canonical(candidate)))

    def test_full_artifact_and_tampered_summary(self):
        with tempfile.TemporaryDirectory() as tmp:
            directory=Path(tmp)
            report,digest=synthetic_artifact(directory)
            result=b.audit(directory,digest)
            self.assertEqual(result["dispositions"],{"no-op":64})
            self.assertEqual(result["referenceRetentions"],16)
            self.assertEqual(result["uniquePilotFixtures"],104)
            report["summary"]["byArm"][b.ARMS[0]["id"]]["referenceRetentions"]=0
            write(directory/"report.json",report)
            with self.assertRaises(ValueError):
                b.audit(directory)
            with self.assertRaises(ValueError):
                b.audit(directory,digest)

    def test_lock_and_assessment_tampering(self):
        with tempfile.TemporaryDirectory() as tmp:
            directory=Path(tmp)
            report,_=synthetic_artifact(directory)
            lock_path=directory/f"lock-{b.SEEDS[0]}.json"
            lock=json.loads(lock_path.read_text())
            lock["arms"][0]["history"][0]["selectedId"]="bad"
            report["runs"][0]["lockSha256"]=write(lock_path,lock)
            write(directory/"report.json",report)
            with self.assertRaises(ValueError):
                b.audit(directory)
        with tempfile.TemporaryDirectory() as tmp:
            directory=Path(tmp)
            report,_=synthetic_artifact(directory)
            report["runs"][0]["arms"][0]["delta"][b.HELD[0]]["32"]["absurd"]=.01
            write(directory/"report.json",report)
            with self.assertRaises(ValueError):
                b.audit(directory)


if __name__=="__main__":
    unittest.main()
