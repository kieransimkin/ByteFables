"""Independent hierarchical selection audit, including seeded edge sampling.

Reconstructs recorded proposals, exact exposure, selection choices and summaries.
Does not regenerate sampled word batches, native encodings or semantic scores.
"""
import argparse
import importlib.util
import json
from pathlib import Path

spec=importlib.util.spec_from_file_location("story_audit",Path(__file__).with_name("audit-coordinated-story-selection.py"))
story=importlib.util.module_from_spec(spec)
spec.loader.exec_module(story)
base=story.base
require,equal,read,sha,canonical,mean=story.require,story.equal,story.read,story.sha,story.canonical,story.mean
DOMAIN="BFL-hierarchical-coordinated-selection/1"
SEEDS=list(range(0x4d464b01,0x4d464b09))
WIDTHS,STRENGTHS,DEV,ASSESS=story.WIDTHS,story.STRENGTHS,story.DEV,story.ASSESS
ARMS=["random","exposure","native-edge","native-batch","native-edge-batch","native-strength","native-hierarchy","shared-hierarchy","native-retain"]
CONTRASTS=[("exposure","random"),("native-edge","random"),("native-batch","random"),("native-edge-batch","native-edge"),("native-edge-batch","native-batch"),("native-strength","random"),("native-hierarchy","native-edge-batch"),("native-hierarchy","shared-hierarchy"),("native-hierarchy","random"),("native-retain","native-hierarchy")]


def fixtures(seed,split,n):
    xs=[]
    for w in WIDTHS:
        for i in range(n):
            key=f"{DOMAIN}:{seed}:{split}:{w}:{i}"
            xs.append((sha(key.encode())+sha((key+":extra").encode()))[:2*w])
    return xs


def random_source(state):
    # Same fixed unsigned LCG and equal-width rejection rule, independently implemented.
    state=state & 0xffffffff
    def draw(n):
        nonlocal state
        require(type(n) is int and 1<=n<=2**32,"random range")
        width=2**32//n
        while True:
            state=(state*1664525+1013904223)&0xffffffff
            if state<width*n:
                return state//width
    return draw


def sampled_edges(seed,top):
    require(len(top)==8,"planning list size")
    a=[p["edges"] for p in top]
    rng=random_source(int(sha(f"{DOMAIN}:{seed}:edges".encode())[:8],16))
    for i in range(4):
        j=i+rng(len(a)-i)
        a[i],a[j]=a[j],a[i]
    return a[:4]


def choices(cells):
    require([(c["edge"],c["strength"]) for c in cells]==[(e,k) for e in range(4) for k in STRENGTHS],"cell order")
    for c in cells:
        require(type(c["anchor"]) is int and c["anchor"] in (0,1),"anchor")
        require(len(c["exposure"])==2 and all(base.finite(v) and 0<=v<=1 for v in c["exposure"]),"exposure")
        require([b["index"] for b in c["pool"]]==[0,1],"batch order")
        require(all(b["status"] in ("qualified","rejected") for b in c["pool"]),"batch status")
    def complete(c):
        return all(b["status"]=="qualified" for b in c["pool"])
    def batch_score(b,key):
        return min(b["development"]["byWidth"][str(w)][key] for w in WIDTHS)
    def cell_score(c,key):
        return min(mean(b["development"]["byWidth"][str(w)][key] for b in c["pool"]) for w in WIDTHS)
    def best(candidates,key):
        return max(candidates,key=key) if candidates else None
    def best_cell(candidates,key):
        return best([c for c in candidates if complete(c)],lambda c:cell_score(c,key))
    def pick(c,key=None):
        if c is None:
            return None
        anchor=c["anchor"]
        order=[i for i in (anchor,1-anchor) if c["pool"][i]["status"]=="qualified"]
        i=(anchor if anchor in order else None) if key is None else best(order,lambda j:batch_score(c["pool"][j],key))
        return None if i is None else dict(edge=c["edge"],strength=c["strength"],batch=i)
    fixed=cells[1]
    large=[c for c in cells if c["strength"]==256]
    edge=best_cell(large,"nativeDelta")
    hierarchy=best_cell(cells,"nativeDelta")
    shared=best_cell(cells,"sharedDelta")
    nh=pick(hierarchy,"nativeDelta")
    retained=nh if nh is not None and batch_score(hierarchy["pool"][nh["batch"]],"nativeDelta")>0 else "reference"
    return {"random":pick(fixed),
            "exposure":pick(best(large,lambda c:min(c["exposure"]))),
            "native-edge":pick(edge),"native-batch":pick(fixed,"nativeDelta"),
            "native-edge-batch":pick(edge,"nativeDelta"),
            "native-strength":pick(best_cell(cells[:2],"nativeDelta")),
            "native-hierarchy":nh,"shared-hierarchy":pick(shared,"sharedDelta"),
            "native-retain":retained}


def summarize(rows):
    arms={}
    for arm in ARMS:
        aa=[r["attempts"][arm] for r in rows]
        ok=[a for a in aa if a["status"]!="missing"]
        by_width={}
        for j,w in enumerate(WIDTHS):
            by_width[str(w)]=dict(
                **{k:mean(a["byWidth"][str(w)][k] for a in ok) for k in story.METRICS},
                fullRankExposure=mean(a["exposure"][j] for a in ok)) if ok else None
        arms[arm]=dict(evaluated=len(ok),missing=len(aa)-len(ok),
            retained=sum(a["status"]=="retained" for a in ok),
            bothWidthsPositive=sum(all(a["byWidth"][str(w)]["nativeDelta"]>0 for w in WIDTHS) for a in ok),
            strengthCounts={str(k):sum(isinstance(a["choice"],dict) and a["choice"]["strength"]==k for a in ok) for k in STRENGTHS},
            byWidth=by_width)
    contrasts={}
    for a,b in CONTRASTS:
        rs=[r for r in rows if all(r["attempts"][arm]["status"]!="missing" for arm in (a,b))]
        by_width={}
        for w in WIDTHS:
            ds=[r["attempts"][a]["byWidth"][str(w)]["nativeDelta"]-r["attempts"][b]["byWidth"][str(w)]["nativeDelta"] for r in rs]
            by_width[str(w)]=dict(n=len(ds),meanDelta=mean(ds),wins=sum(x>0 for x in ds),ties=sum(x==0 for x in ds),losses=sum(x<0 for x in ds))
        contrasts[a+"-minus-"+b]=by_width
    return dict(seeds=len(rows),byArm=arms,contrasts=contrasts)


def audit(qualification,artifact,expected,planning,ledger):
    require(base.hex64(expected),"independently obtained report digest required")
    report,digest=read(artifact/"report.json",expected)
    require((report["schema"],report["seeds"],report["arms"])==(DOMAIN,SEEDS,ARMS),"protocol")
    ref=planning["referenceId"]
    model=next(m for m in ledger["models"] if m["mode"]=="payload-block-spread")
    require(ref==report["referenceId"]==model["id"],"reference identity")
    read(qualification/"report.json",ledger["source"]["reportSha256"])
    read(qualification/"lock.json",ledger["source"]["lockSha256"])
    reference,_=read(qualification/(ref+".genome.json"),model["fileSha256"])
    require(sha(canonical(reference))==ref,"canonical reference")
    radices=base.clause_counts(reference,{})
    require(tuple(map(str,radices))==(ledger["shortRadix"],ledger["longRadix"]),"reference radices")
    capacities={w:base.capacity(*radices,w) for w in ledger["caps"]}
    root=artifact/"shards"
    require({x.name for x in artifact.iterdir()}=={"report.json","shards"},"artifact root")
    require({x.name for x in root.iterdir()}=={f"seed-{s}" for s in SEEDS},"shards")
    files,rows,seen={},[],set()
    qualified_ids,assessed=set(),set()
    counts=dict(seeds=8,cells=0,poolSlots=0,qualified=0,rejected=0,opportunities=0,evaluated=0,
                missing=0,retained=0,developmentObservations=0,assessmentArmObservations=0)
    top=planning["strengths"]["256"]["topEight"]
    for seed in SEEDS:
        prefix=f"seed-{seed}/"
        folder=root/f"seed-{seed}"
        def get(name):
            key=prefix+name
            require(key in report["files"],"unlisted member")
            obj,h=read(folder/name,report["files"][key])
            require(files.setdefault(key,h)==h,"member drift")
            return obj
        r,l=get("report.json"),get("lock.json")
        row=r["row"]
        require((r["schema"],l["schema"],l["seed"],row["seed"],r["referenceId"],l["referenceId"])==(DOMAIN,DOMAIN,seed,seed,ref,ref),"shard identity")
        require(row["lockSha256"]==files[prefix+"lock.json"],"lock digest")
        require(l["edges"]==sampled_edges(seed,top),"seeded edge draw")
        require([(c["edge"],c["strength"]) for c in l["cells"]]==[(e,k) for e in range(4) for k in STRENGTHS],"cell coverage")
        for split,n in (("gate",8),("development",DEV),("assessment",ASSESS)):
            xs=fixtures(seed,split,n)
            require(len(set(xs))==len(xs) and not seen.intersection(xs),"fixture overlap")
            seen.update(xs)
            if split!="gate":
                require(l[split+"FixtureSha256"]==story.fixture_digest(xs),"panel digest")
        dev_ref,assessment_ref={},{}
        names={"report.json","lock.json"}
        same_dev,same_assessment={},{}
        for c in l["cells"]:
            counts["cells"]+=1
            k=c["strength"]
            pair=l["edges"][c["edge"]]
            require([b["index"] for b in c["pool"]]==[0,1],"batch coverage")
            require(c["pool"][0]["exposure"]==c["pool"][1]["exposure"],"matched exact exposure")
            for b in c["pool"]:
                counts["poolSlots"]+=1
                require(base.finite(b["localGain"]) and -1<=b["localGain"]<=1,"local gain")
                g,edges=base.reconstruct(reference,b["edits"],k)
                require([list(e) for e in edges]==pair,"locked pair")
                require(base.hex64(b["id"]) and b["id"]!=ref and sha(canonical(g))==b["id"],"candidate identity")
                base.check_exposure(reference,edges,b["exposure"],radices)
                equal(c["exposure"],[e["fullRankExposure"] for e in b["exposure"]],"cell exposure")
                # At 64 swaps these exact pairs need not be in that strength's top eight.
                if k==256:
                    plan=next(x for x in top if x["edges"]==pair)
                    equal(c["exposure"],plan["fullRankExposure"],"pinned high-strength exposure")
                if b["status"]=="rejected":
                    require(isinstance(b["reason"],str) and b["reason"] and "development" not in b,"rejection receipt")
                    counts["rejected"]+=1
                    continue
                require(b["status"]=="qualified","batch status")
                cert=b["certificate"]
                require((cert["status"],cert["checksumBits"],cert["scheme"])==("construction-verified",32,"mixed-width-distinct-permutation+payload-block-spread"),"certificate")
                require([(s["size"],s["maxWords"]) for s in cert["sizes"]]==list(zip(ledger["widths"],ledger["caps"])),"caps")
                require(all(int(s["capacity"])==capacities[s["maxWords"]] for s in cert["sizes"]),"capacity")
                v=b["validation"]
                require(type(v["tests"]) is int and v["tests"]>=16 and type(v["mutations"]) is int and v["mutations"]>0 and v["mutationAccepts"]==0,"finite gate receipt")
                name=b["id"]+".genome.json"
                require(get(name)==g,"stored genome")
                names.add(name)
                qualified_ids.add(b["id"])
                d=b["development"]
                equal(story.summarize_observations(d["obs"],DEV,dev_ref),d["byWidth"],"development means")
                require(same_dev.setdefault(b["id"],d)==d,"duplicate genome development drift")
                counts["qualified"]+=1
                counts["developmentObservations"]+=2*DEV
        chosen=choices(l["cells"])
        require(chosen==l["choices"]==row["choices"],"development decision replay")
        require(list(row["attempts"])==ARMS,"policy coverage")
        for arm in ARMS:
            a=row["attempts"][arm]
            choice=chosen[arm]
            counts["opportunities"]+=1
            require(a["choice"]==choice,"selected coordinates")
            if choice is None:
                require(a==dict(choice=None,status="missing"),"missing receipt")
                counts["missing"]+=1
                continue
            if choice=="reference":
                require(a["status"]=="retained" and a["id"]==ref and a["exposure"]==[0,0],"retention identity")
                require(all(o[k]==0 for o in a["obs"] for k in story.METRICS),"nonzero retention")
                counts["retained"]+=1
            else:
                c=l["cells"][2*choice["edge"]+STRENGTHS.index(choice["strength"])]
                b=c["pool"][choice["batch"]]
                require(a["status"]==b["status"]=="qualified" and a["id"]==b["id"] and a["exposure"]==c["exposure"],"selected candidate receipt")
            equal(story.summarize_observations(a["obs"],ASSESS,assessment_ref),a["byWidth"],"assessment means")
            evidence=(a["obs"],a["byWidth"])
            require(same_assessment.setdefault(a["id"],evidence)==evidence,"duplicate genome assessment drift")
            counts["evaluated"]+=1
            counts["assessmentArmObservations"]+=2*ASSESS
            assessed.add((seed,a["id"]))
        require({x.name for x in folder.iterdir()}==names,"shard membership")
        equal(summarize([row]),r["summary"],"shard summary")
        rows.append(row)
    require(len(seen)==1664,"fixture count")
    require(counts["cells"]==64 and counts["poolSlots"]==128 and counts["opportunities"]==72,"design counts")
    require(files==report["files"] and rows==report["rows"],"aggregate members")
    summary=summarize(rows)
    equal(summary,report["summary"],"aggregate summary")
    counts["distinctQualifiedGenomes"]=len(qualified_ids)
    counts["distinctAssessedSeedGenomes"]=len(assessed)
    return dict(schema="BFL-hierarchical-selection-independent-audit/1",reportSha256=digest,
                files=files,fixtureCount=len(seen),counts=counts,summary=summary,
                limitations="Replays seeded edge sampling, structure and recorded selection/summary arithmetic, not word-batch RNG, native encoding, scorer or finite corruption tests.")


def main():
    p=argparse.ArgumentParser(description=__doc__)
    p.add_argument("qualification",type=Path)
    p.add_argument("artifact",type=Path)
    p.add_argument("report_sha256")
    p.add_argument("output",type=Path)
    a=p.parse_args()
    root=Path(__file__).resolve().parents[2]/"docs/research-paper"
    planning,_=read(root/"coordinated-exchange-planning-v1.json")
    ledger,_=read(root/"native-payload-block-qualification-results-v1.json")
    r=audit(a.qualification,a.artifact,a.report_sha256,planning,ledger)
    with a.output.open("x") as f:
        json.dump(r,f,indent=2,allow_nan=False)
        f.write("\n")
    print(json.dumps(r["counts"],indent=2))


if __name__=="__main__":
    main()
