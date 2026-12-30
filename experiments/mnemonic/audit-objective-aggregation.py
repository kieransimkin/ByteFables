"""Independent stored-evidence audit of the factorial objective pilot.

Verifies identity, reciprocal edits, selection and assessment arithmetic, not
native encoding, RNG proposal generation, quality inference or lock timing.
"""
import argparse
from collections import Counter
from copy import deepcopy
import importlib.util
import json
from pathlib import Path

_spec = importlib.util.spec_from_file_location("previous", Path(__file__).with_name("audit-objective-evolution.py"))
_prev = importlib.util.module_from_spec(_spec)
_spec.loader.exec_module(_prev)
need, sha, canonical, read = _prev.need, _prev.sha, _prev.canonical, _prev.read
DEV, HELD, WIDTHS, METRICS, COUNTS = _prev.DEV, _prev.HELD, _prev.WIDTHS, _prev.METRICS, _prev.COUNTS
DOMAIN = "BFL-glimmerfable-objective-aggregation/1"
SEEDS = (0x4d464a01, 0x4d464a02)
ARMS = [{"id": f"{g}-{'bounded' if t else 'strict'}-{a}", "goal": g,
         "tolerance": t, "aggregation": a}
        for g in ("absurd", "diligent") for t in (0,.02) for a in ("worst","mean")]
MAX_TARGET_LOSS = .02


def avg(xs):
    # Match JS left-to-right addition, including selection tie boundaries.
    total = 0.0
    for x in xs:
        total += x
    return total/len(xs)


def equal(actual, expected, context):
    if isinstance(expected, dict):
        need(isinstance(actual,dict) and actual.keys()==expected.keys(), context+" keys")
        for k,v in expected.items():
            equal(actual[k],v,context+"."+k)
    elif isinstance(expected,list):
        need(isinstance(actual,list) and len(actual)==len(expected),context+" length")
        for i,(a,b) in enumerate(zip(actual,expected)):
            equal(a,b,context+f"[{i}]")
    elif type(expected) in (int,float):
        need(_prev.close(actual,expected),context+" value")
    else:
        need(type(actual) is type(expected) and actual==expected,context+" value")


def fixtures(seed,split):
    return [(sha(k.encode())+sha((k+":extra").encode()))[:2*int(w)]
            for w in WIDTHS for i in range(COUNTS[split])
            for k in [f"{DOMAIN}:{seed}:{split}:{w}:{i}"]]


def objective(row,ref,arm):
    ds = _prev.deltas(row,ref,arm["goal"])
    cs = _prev.deltas(row,ref,"coherent")
    return {"eligible":min(cs)>=-arm["tolerance"] and min(ds)>=-MAX_TARGET_LOSS,
            "worst":min(ds),"mean":avg(ds),"worstCoherence":min(cs),
            "targetDeltas":ds,"coherenceDeltas":cs}


def select(rows,ref,arm):
    order = ("mean","worst") if arm["aggregation"]=="mean" else ("worst","mean")
    best = ref
    for row in rows:
        a,b = objective(row,ref,arm),objective(best,ref,arm)
        if a["eligible"] and tuple(a[k] for k in order)>tuple(b[k] for k in order):
            best = row
    return best


def check_edit(parent,receipt,ident):
    edit=receipt["edit"]
    proposal=receipt["proposal"]
    if edit is None:
        need(proposal["status"]=="no-eligible-pair" and sha(canonical(parent))==ident,"No-op identity")
        return
    need(proposal["status"]=="proposed" and edit["changedRanks"]==2 and len(edit["edges"])==2,
         "Reciprocal edit shape")
    a,b=edit["edges"]
    need(a["before"]==b["after"] and b["before"]==a["after"] and a["before"]!=b["before"]
         and a["sentence"]==b["sentence"] and a["node"]!=b["node"],"Reciprocal edit")
    need(len(proposal["samples"])==16 and proposal["selectedIndex"]==proposal["randomIndex"]
         and type(proposal["selectedIndex"]) is int and 0<=proposal["selectedIndex"]<16,"Proposal choice")
    sample=proposal["samples"][proposal["selectedIndex"]]
    need({sample["x"],sample["y"]}=={a["before"],b["before"]},"Sample binding")
    original_edges=[parent["resources"]["sentences"][e["sentence"]]["graph"]["nodes"][e["node"]]["edges"][e["index"]]["words"] for e in (a,b)]
    left,right=map(set,original_edges)
    shared,union=len(left&right),len(left|right)
    need(shared==edit["shared"]==proposal["shared"] and union==edit["union"]==proposal["union"]
         and 2*shared>=union and min(map(len,original_edges))>1
         and 2*min(map(len,original_edges))>=max(map(len,original_edges)), "Edge compatibility")
    candidate=deepcopy(parent)
    for e in (a,b):
        nodes=candidate["resources"]["sentences"][e["sentence"]]["graph"]["nodes"]
        node=nodes[e["node"]]
        edge=node["edges"][e["index"]]
        need(edge["to"]==edit["to"] and len(edge["words"])==e["words"]
             and edge["words"][e["rank"]]==e["before"]
             and all(e["after"] not in x["words"] for x in node["edges"]),"Edit precondition")
        edge["words"][e["rank"]]=e["after"]
    need(sha(canonical(candidate))==ident,"Reconstructed candidate digest")


def summarize(runs):
    def find(r,id):
        return next(a for a in r["arms"] if a["arm"]["id"]==id)
    def width_means(rows):
        return {w:{k:avg([a["delta"][p][w][k] for a in rows for p in HELD])
                   for k in METRICS} for w in WIDTHS}
    by_arm={}
    for arm in ARMS:
        rows=[find(r,arm["id"]) for r in runs]
        by_arm[arm["id"]]={"referenceRetentions":sum(a["referenceRetained"] for a in rows),
            "distinctFinalIds":len({a["id"] for a in rows}),"byWidth":width_means(rows)}
    contrasts={}
    for goal in ("absurd","diligent"):
        for c,t in (("strict-worst","strict-mean"),("bounded-worst","bounded-mean"),
                    ("strict-worst","bounded-worst"),("strict-mean","bounded-mean")):
            c,t=goal+"-"+c,goal+"-"+t
            pairs=[]
            for r in runs:
                a,b=find(r,c),find(r,t)
                pairs.append({"seed":r["seed"],"sameId":a["id"]==b["id"],
                    "byWidth":{w:{k:avg([b["delta"][p][w][k]-a["delta"][p][w][k] for p in HELD])
                                  for k in METRICS} for w in WIDTHS}})
            contrasts[t+"-minus-"+c]={"pairs":pairs,
                "meanByWidth":{w:{k:avg([p["byWidth"][w][k] for p in pairs]) for k in METRICS} for w in WIDTHS}}
    return {"byArm":by_arm,"contrasts":contrasts,
            "contrastConvention":"treatment-minus-control; descriptive paired seed means"}


def audit(directory,expected_report_sha=None):
    raw=(directory/"report.json").read_bytes()
    digest=sha(raw)
    need(expected_report_sha is None or digest==expected_report_sha,"Report digest mismatch")
    report=json.loads(raw)
    need(report["schema"]==DOMAIN and report["config"]=={
         "seeds":list(SEEDS),"arms":ARMS,"generations":2,"proposals":2,
         "counts":COUNTS,"maxTargetLoss":MAX_TARGET_LOSS},"Configuration")
    need(report["source"]["caps"]==_prev.CAPS and report["selectedModel"] is None
         and report["admittedSources"]==0 and report["humanMemorabilityMeasured"] is False,"Scope")
    ref_id=report["source"]["referenceId"]
    need([r["seed"] for r in report["runs"]]==list(SEEDS),"Seed coverage")
    seen=set(_prev.base_fixtures())
    for seed in _prev.SEEDS:
        for split in COUNTS:
            seen.update(_prev.fixtures(seed,split))
    for panel in ("fresh-a","fresh-b"):
        for w in WIDTHS:
            for i in range(32):
                key=f"BFL-full-pool-transfer/1:{panel}:{w}:{i}"
                seen.add((sha(key.encode())+sha((key+":extra").encode()))[:2*int(w)])
    new_fixtures=set()
    expected_files={"report.json"}
    genomes={}
    stats=Counter()
    final_rows=[]

    def genome(ident):
        need(isinstance(ident,str) and len(ident)==64 and all(c in "0123456789abcdef" for c in ident),"Genome ID")
        name=ident+".genome.json"
        expected_files.add(name)
        if ident not in genomes:
            g=read(directory/name)
            need(sha(canonical(g))==ident,"Genome commitment")
            genomes[ident]=g
        return genomes[ident]

    for run in report["runs"]:
        seed=run["seed"]
        for split in COUNTS:
            for x in fixtures(seed,split):
                need(x not in seen and x not in new_fixtures,"Fixture collision")
                new_fixtures.add(x)
        name=f"lock-{seed}.json"
        expected_files.add(name)
        lock=read(directory/name,run["lockSha256"])
        need(lock["schema"]==DOMAIN and lock["seed"]==seed,"Lock identity")
        need(lock["gateFixtureSha256"]==sha(canonical(_prev.base_fixtures()+fixtures(seed,"gate")))
             and lock["developmentFixtureSha256"]=={p:sha(canonical(fixtures(seed,p))) for p in DEV}
             and run["assessmentFixtureSha256"]=={p:sha(canonical(fixtures(seed,p))) for p in HELD},"Fixture commitments")
        ref=lock["reference"]
        need(ref["id"]==ref_id and ref["status"]=="qualified","Reference")
        genome(ref_id)
        _prev.check_gate(ref,ref)
        _prev.check_assessment(run["baseline"])
        need([a["arm"] for a in lock["arms"]]==[a["arm"] for a in run["arms"]]==ARMS,"Arm coverage")
        known={ref_id:ref}
        dispositions={}
        receipts={}
        checked_edits=set()
        held_cache={ref_id:run["baseline"]}
        for locked,held in zip(lock["arms"],run["arms"]):
            arm=locked["arm"]
            parent=ref
            need([h["generation"] for h in locked["history"]]==[1,2],"Generation coverage")
            for h in locked["history"]:
                need(h["parentId"]==parent["id"] and [a["slot"] for a in h["attempts"]]==[0,1],"Parent/slot")
                pool=[ref]+([] if parent["id"]==ref_id else [parent])
                for a in h["attempts"]:
                    receipt=a["proposal"]
                    rng=int(sha(f'{DOMAIN}:{seed}:{h["generation"]}:{a["slot"]}:rng'.encode())[:8],16)
                    need(receipt["parentId"]==parent["id"] and receipt["rngSeed"]==rng,"RNG receipt")
                    key=(parent["id"],h["generation"],a["slot"])
                    pair=(a["id"],receipt)
                    need(key not in receipts or receipts[key]==pair,"Matched proposal mismatch")
                    receipts[key]=pair
                    status=a["status"]
                    need(status in ("qualified","rejected","no-op"),"Attempt disposition")
                    stats[status]+=1
                    ident=a["id"]
                    if key not in checked_edits:
                        check_edit(genome(parent["id"]),receipt,ident)
                        checked_edits.add(key)
                    if status=="no-op":
                        need(ident==parent["id"] and receipt["edit"] is None,"No-op disposition")
                        continue
                    need(receipt["edit"] is not None and ident!=parent["id"],"Nontrivial proposal")
                    need(ident not in dispositions or dispositions[ident]==status,"Repeated disposition")
                    dispositions[ident]=status
                    if status=="rejected":
                        need(isinstance(a["reason"],str) and bool(a["reason"]),"Rejection reason")
                        continue
                    _prev.check_gate(a,ref)
                    genome(ident)
                    equal(a["objective"],objective(a,ref,arm),"Proposal objective")
                    if ident in known:
                        need(all(a[k]==known[ident][k] for k in ("development","certificate","validation")),"Repeated evidence")
                    known[ident]=a
                    if all(r["id"]!=ident for r in pool):
                        pool.append(a)
                parent=select(pool,ref,arm)
                need(h["selectedId"]==parent["id"],"Selection replay")
                equal(h["objective"],objective(parent,ref,arm),"Selected objective")
            need(locked["finalId"]==held["id"]==parent["id"],"Final identity")
            need(held["referenceRetained"] is (parent["id"]==ref_id),"Retention flag")
            quality=held["quality"]
            _prev.check_assessment(quality)
            need(parent["id"] not in held_cache or held_cache[parent["id"]]==quality,"Same identity assessment")
            held_cache[parent["id"]]=quality
            delta={p:{w:{k:quality[p]["means"][w][k]-run["baseline"][p]["means"][w][k]
                         for k in METRICS} for w in WIDTHS} for p in HELD}
            equal(held["delta"],delta,"Holdout delta")
            final_rows.append({"seed":seed,"arm":arm["id"],"id":parent["id"],
                               "referenceRetained":held["referenceRetained"],"development":objective(parent,ref,arm),
                               "delta":delta})
    need(len(new_fixtures)==104 and sum(stats.values())==64 and len(final_rows)==16,"Denominators")
    need({p.name for p in directory.iterdir()}==expected_files,"Artifact membership")
    summary=summarize(report["runs"])
    equal(report["summary"],summary,"Summary")
    return {"schema":"BFL-objective-aggregation-audit/1","sourceReportSha256":digest,
            "proposalOpportunities":64,"dispositions":dict(stats),"uniqueGenomeFiles":len(genomes),
            "uniquePilotFixtures":104,"referenceRetentions":sum(r["referenceRetained"] for r in final_rows),
            "finalSelections":final_rows,"summary":summary,"nativeReplayPerformed":False,
            "proposalRngRegenerated":False,"unselectedHoldoutMeasured":False,"selectedModel":None}


if __name__=="__main__":
    p=argparse.ArgumentParser(description=__doc__)
    p.add_argument("directory",type=Path)
    p.add_argument("--expected-report-sha256")
    a=p.parse_args()
    print(json.dumps(audit(a.directory,a.expected_report_sha256),sort_keys=True,indent=2))
