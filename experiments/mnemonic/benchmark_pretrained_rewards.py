"""Matched pretrained representation benchmark and frozen linear-head export."""
import argparse
import importlib.metadata
import json
from collections import defaultdict
from itertools import combinations
from pathlib import Path
import numpy as np
from pretrained_reward import (FrozenMiniLM, TRAINING, CRITERIA, sha256, validate_context,
    validate_labels, parse_triple, fit_linear, logits, pair_metrics, ordinal_metrics)

def read(p):
    return json.loads(Path(p).read_text(encoding="utf-8"))

def write(p,x):
    Path(p).write_text(json.dumps(x,sort_keys=True,separators=(",",":"),allow_nan=False)+"\n",encoding="utf-8")

def lemma_summary(z,y,rows):
    # Pairs within a verb lemma are dependent. Report equal-lemma macro
    # accuracy and an exploratory cluster bootstrap, not an iid pair CI.
    by=defaultdict(list)
    for score,target,row in zip(z,y,rows):
        by[row["lemma"]].append(float((target==1 and score>1e-10) or (target==0 and score < -1e-10)))
    if not by:
        return {"lemmas":0,"macroAccuracy":None,"clusterBootstrap95":None}
    means=np.asarray([np.mean(by[k]) for k in sorted(by)])
    rng=np.random.default_rng(0x4c454d4d)
    samples=means[rng.integers(0,len(means),size=(2000,len(means)))].mean(axis=1)
    return {"lemmas":len(means),"macroAccuracy":float(means.mean()),
            "clusterBootstrap95":[float(x) for x in np.percentile(samples,[2.5,97.5])]}

def context_benchmark(rows, encoder):
    sentences=sorted({r[k] for r in rows for k in ("left","right")})
    enc=encoder.encode(sentences,target=True)
    idx={s:i for i,s in enumerate(sentences)}
    nouns=sorted({parse_triple(s)[2] for s in sentences})
    noun_emb=encoder.encode(nouns)["sentence"]
    nidx={s:i for i,s in enumerate(nouns)}
    features={"target-only":np.stack([noun_emb[nidx[parse_triple(s)[2]]] for s in sentences]),
              "sentence":enc["sentence"],"contextual-target":enc["contextual-target"],
              "sentence-plus-target":np.concatenate([enc["sentence"],enc["contextual-target"]],axis=1)/np.sqrt(2)}
    y=np.asarray([r["choice"]=="left" for r in rows],dtype=float)
    train=np.asarray([r["split"]=="train" for r in rows])
    li,ri=([idx[r[k]] for r in rows] for k in ("left","right"))
    heads,results,predictions={}, {}, {}
    for name,fs in features.items():
        x=fs[li]-fs[ri]
        head=fit_linear(x[train],y[train])
        z=logits(head,x)
        heads[name]=head
        predictions[name]=z.tolist()
        results[name]={}
        for split in ("train","holdout"):
            results[name][split]={}
            for kind in ("all","original","reciprocal"):
                select=[i for i,r in enumerate(rows) if r["split"]==split and (kind=="all" or kind==r["kind"])]
                results[name][split][kind]={**pair_metrics(z[select],y[select],[rows[i]["block"] for i in select]),
                    **lemma_summary(z[select],y[select],[rows[i] for i in select])}
    # Review selection is train-side only. Prioritise small absolute margins,
    # not the heldout benchmark. Human review is not fabricated here.
    primary=np.asarray(predictions["sentence-plus-target"])
    uncertainty=sorted(np.flatnonzero(train),key=lambda i:(abs(primary[i]),int(i)))[:48]
    review=[{**rows[i],"rowIndex":int(i),"margin":float(primary[i]),"status":"needs-human-review",
             "selection":"small absolute pretrained ranking margin (training split only)"} for i in uncertainty]
    return heads,results,predictions,review

def quality_benchmark(rows, original, encoder):
    # v1 preserves v0; both exact original/added held-out groups remain fixed.
    known={r["text"] for r in original}
    if any(r not in rows for r in original):
        raise ValueError("Expanded quality labels do not preserve v0")
    x=encoder.encode([r["text"] for r in rows])["sentence"]
    train=np.asarray([r["split"]=="train" for r in rows])
    groups=defaultdict(list)
    for i,r in enumerate(rows):
        groups[(r["split"],r["group"])].append(i)
    pairs=[(i,j) for indices in groups.values() for i,j in combinations(indices,2)]
    left,right=np.asarray(pairs).T
    px=x[left]-x[right]
    pt=train[left]
    if np.any(pt!=train[right]):
        raise ValueError("Quality pair split leakage")
    heads,results={},{}
    for k in CRITERIA:
        y=np.asarray([r["ratings"][k]/4 for r in rows],dtype=float)
        py=(np.sign(y[left]-y[right])+1)/2
        ordinal=fit_linear(x[train],y[train],intercept=True)
        # Preserve the ordinal anchor through joint ordinal/pair loss: equal
        # total training weight for the two components; pair intercept zero.
        # Implement via an explicit bias feature for ordinal rows only.
        # Bias regularisation is tiny but included in the common L2.
        ox=np.column_stack([x[train],np.ones(train.sum())])
        qx=np.column_stack([px[pt],np.zeros(pt.sum())])
        joint=fit_linear(np.concatenate([ox,qx]),np.concatenate([y[train],py[pt]]),
            weights=np.concatenate([np.full(train.sum(),.5/train.sum()),np.full(pt.sum(),.5/pt.sum())]))
        joint={"weights":joint["weights"][:-1],"bias":joint["weights"][-1]}
        heads[k]={"ordinal":ordinal,"joint":joint}
        results[k]={}
        for name,head in heads[k].items():
            z=logits(head,x)
            # Bias cancels in every within-group comparison.
            pz=z[left]-z[right]
            results[k][name]={}
            for split in ("original","added","all"):
                select=np.asarray([r["split"]=="holdout" and (split=="all" or ((r["text"] in known)==(split=="original"))) for r in rows])
                ps=select[left]&select[right]
                if not select.any() or not ps.any():
                    raise ValueError("Missing fixed quality evaluation groups")
                results[k][name][split]={"ordinal":ordinal_metrics(z[select],y[select]),
                                           "preferences":pair_metrics(pz[ps],py[ps])}
    return heads,results

def main():
    p=argparse.ArgumentParser(description=__doc__)
    for name in ["dataset","previous-evaluation","previous-model","labels","original-labels","surface-evaluation","onnx","tokenizer","output","report","predictions","review","blind-review"]:
        p.add_argument("--"+name,required=True)
    a=p.parse_args()
    dataset=read(a.dataset)
    rows=validate_context(dataset)
    previous=read(a.previous_evaluation)
    pm=read(a.previous_model)
    if (previous.get("schema")!="BFL-contextual-evaluation/0" or
        pm.get("provenance",{}).get("datasetSha256")!=sha256(a.dataset) or
        previous.get("modelSha256")!=sha256(a.previous_model)):
        raise ValueError("Baseline was not trained/evaluated on this exact dataset")
    n=sum(r["split"]=="holdout" for r in rows)
    if any(v["holdout"]["all"]["pairs"]!=n for v in previous["evaluation"].values()):
        raise ValueError("Different baseline evaluation population")
    labels,original=validate_labels(read(a.labels)),validate_labels(read(a.original_labels))
    surface=read(a.surface_evaluation)
    if surface.get("schema")!="BFL-source-quality-benchmark/0" or surface["datasets"]["expanded"]["sha256"]!=sha256(a.labels) or surface["datasets"]["original"]["sha256"]!=sha256(a.original_labels):
        raise ValueError("Surface baseline label digest mismatch")
    encoder=FrozenMiniLM(a.onnx,a.tokenizer)
    context,ce,preds,review=context_benchmark(rows,encoder)
    quality,qe=quality_benchmark(labels,original,encoder)
    provenance={**encoder.provenance,"datasetSha256":sha256(a.dataset),"labelsSha256":sha256(a.labels),
        "originalLabelsSha256":sha256(a.original_labels),"previousEvaluationSha256":sha256(a.previous_evaluation),
        "surfaceEvaluationSha256":sha256(a.surface_evaluation),"builderSha256":sha256(__file__),
        "encoderCodeSha256":sha256(Path(__file__).with_name("pretrained_reward.py")),
        "dependencies":{k:importlib.metadata.version(k) for k in ("numpy","onnxruntime","tokenizers")}}
    warning="Frozen pretrained features; labels are policy-derived and illustrative, not human acceptability or recall. No default promotion or decoder dependency."
    model={"schema":"BFL-pretrained-reward/0","provenance":provenance,"training":TRAINING,
           "contextualHeads":context,"qualityHeads":quality,"warning":warning}
    write(a.output,model)
    write(a.predictions,{"schema":"BFL-pretrained-context-predictions/0","datasetSha256":provenance["datasetSha256"],
                        "modelSha256":sha256(a.output),"logitDifferences":preds})
    write(a.review,{"schema":"BFL-pretrained-review-queue/0","datasetSha256":provenance["datasetSha256"],
                   "modelSha256":sha256(a.output),"rows":review,"warning":"Training-side suggestions only; obtain real human votes separately."})
    # Publish a separate reviewer view with no expected answer, model score,
    # lexical category or action tag. The keyed review queue stays separate.
    blind_rows=[{"id":"context-"+str(r["rowIndex"]),"left":r["left"],"right":r["right"],
                 "choice":None,"comment":""} for r in review]
    write(a.blind_review,{"schema":"BFL-blind-context-review/0","datasetSha256":provenance["datasetSha256"],
          "instructions":"For each pair, independently choose left, right, tie, or unsure according to naturalness of the verb-object combination in the intended literal or whimsical sentence. Absurdity is intentional; do not require literal subject plausibility. No expected answers are shown.",
          "rows":blind_rows})
    report={"schema":"BFL-pretrained-evaluation/0","provenance":provenance,"modelSha256":sha256(a.output),
            "contextual":{"wordnetBaselines":previous["evaluation"],"pretrained":ce},
            "quality":{"surfaceBaselines":{"ordinal":surface["ordinal"],"preferences":surface["preferences"]},"pretrained":qe},
            "reviewRows":len(review),"warning":warning}
    write(a.report,report)
    # Keep CI logs concise; full per-head metrics and provenance are artifacts.
    print(json.dumps({"schema":report["schema"],"provenance":provenance,"modelSha256":report["modelSha256"],
          "contextual":{k:{"all":v["holdout"]["all"],"reciprocal":v["holdout"]["reciprocal"]} for k,v in ce.items()},
          "wordnetBaselines":{k:v["holdout"]["all"] for k,v in previous["evaluation"].items()},
          "quality":{k:{split:{"ordinalMAE":v["ordinal"][split]["ordinal"]["mae"],
                     "jointMAE":v["joint"][split]["ordinal"]["mae"],
                     "jointPairAccuracy":v["joint"][split]["preferences"]["accuracy"]} for split in ("original","added","all")} for k,v in qe.items()},
          "reviewRows":len(review),"warning":warning},indent=2,allow_nan=False))

if __name__=="__main__":
    main()
