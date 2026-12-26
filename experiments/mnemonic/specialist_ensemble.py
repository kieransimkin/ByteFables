"""Train-only group cross-fitted specialist reward ensemble.

This is a host research model for synthetic public text. It does not change
the exact codec, grammar gate, or previous default reward model.
"""
import argparse
import hashlib
import json
from collections import defaultdict
from itertools import combinations
from pathlib import Path
import numpy as np
from pretrained_reward import (FrozenMiniLM, CRITERIA, TRAINING, validate_labels,
                               sha256, fit_linear, logits, pair_metrics, ordinal_metrics)

GRID=(0.,.25,.5,.75,1.)

def read(path):
    return json.loads(Path(path).read_text(encoding="utf-8"))

def write(path,value):
    Path(path).write_text(json.dumps(value,sort_keys=True,separators=(",",":"),allow_nan=False)+"\n",encoding="utf-8")

def groups_and_pairs(rows):
    groups=defaultdict(list)
    for i,r in enumerate(rows):
        groups[r["group"]].append(i)
    return np.asarray([pair for g in groups.values() for pair in combinations(g,2)],dtype=np.int64).reshape(-1,2)

def fold_assignment(rows):
    groups=sorted({r["group"] for r in rows if r["split"]=="train"},
                  key=lambda g:hashlib.sha256(("BFL-ensemble-v0:"+g).encode()).hexdigest())
    if len(groups)<10:
        raise ValueError("Insufficient training groups")
    return {g:i%5 for i,g in enumerate(groups)}

def joint_head(x,y,pairs,fit):
    left,right=pairs.T
    select=fit[left]&fit[right]
    if not fit.any() or not select.any():
        raise ValueError("Empty fitting split")
    px=x[left[select]]-x[right[select]]
    py=(np.sign(y[left[select]]-y[right[select]])+1)/2
    ox=np.column_stack([x[fit],np.ones(fit.sum())])
    qx=np.column_stack([px,np.zeros(len(px))])
    h=fit_linear(np.concatenate([ox,qx]),np.concatenate([y[fit],py]),
                 weights=np.concatenate([np.full(fit.sum(),.5/fit.sum()),np.full(len(px),.5/len(px))]))
    return {"weights":h["weights"][:-1],"bias":h["weights"][-1]}

def balanced_loss(z,y,groups):
    losses=np.logaddexp(0,z)-y*z
    buckets=defaultdict(list)
    for g,v in zip(groups,losses):
        buckets[g].append(v)
    if not buckets:
        raise ValueError("Empty mixture selection group")
    return float(np.mean([np.mean(v) for v in buckets.values()]))

def choose_mixture(surface,transformer,y,rows,pairs):
    """Fixed convex logit mixture grid; equal group weight, ordinal+pair loss.

    Inputs here must contain ONLY training rows and their out-of-fold logits.
    No test labels, test features, or full-fit training predictions.
    """
    if any(r["split"]!="train" for r in rows):
        raise ValueError("Mixture selection requires training rows only")
    left,right=pairs.T
    if any(rows[i]["group"]!=rows[j]["group"] for i,j in pairs):
        raise ValueError("Mixture pair crosses groups")
    py=(np.sign(y[left]-y[right])+1)/2
    reports=[]
    for a in GRID:
        z=(1-a)*surface+a*transformer
        ordinal=balanced_loss(z,y,[r["group"] for r in rows])
        pair=balanced_loss(z[left]-z[right],py,[rows[i]["group"] for i in left])
        reports.append({"minilmWeight":a,"ordinalLoss":ordinal,"pairLoss":pair,"selectionLoss":.5*(ordinal+pair)})
    # Fixed tie break prefers the simpler/cheaper surface-only model.
    return min(reports,key=lambda r:(r["selectionLoss"],r["minilmWeight"])),reports

def load_surface(rows,data):
    if data["schema"]!="BFL-surface-oof/0" or data["folds"]!=fold_assignment(rows):
        raise ValueError("Surface OOF split mismatch")
    index={}
    for split,key in [("train","oof"),("holdout","heldout")]:
        expected={r["text"]:r for r in rows if r["split"]==split}
        for item in data[key]:
            t=item["text"]
            if t not in expected or t in index or item["group"]!=expected[t]["group"] or (split=="train" and item["fold"]!=data["folds"][item["group"]]):
                raise ValueError("Unexpected surface prediction")
            if set(item["logits"])!=set(CRITERIA) or not all(np.isfinite(v) for v in item["logits"].values()):
                raise ValueError("Invalid surface logits")
            index[t]=item["logits"]
        if any(t not in index for t in expected):
            raise ValueError("Incomplete OOF predictions")
    return np.asarray([[index[r["text"]][k] for k in CRITERIA] for r in rows])

def fit_ensemble(rows,original,x,surface):
    folds=fold_assignment(rows)
    train=np.asarray([r["split"]=="train" for r in rows])
    all_pairs=groups_and_pairs(rows)
    left,right=all_pairs.T
    train_rows=[r for r in rows if r["split"]=="train"]
    tp=groups_and_pairs(train_rows)
    old={r["text"] for r in original}
    if any(r not in rows for r in original):
        raise ValueError("Original dataset changed")
    heads,report,oof={},{},{}
    for i,k in enumerate(CRITERIA):
        y=np.asarray([r["ratings"][k]/4 for r in rows],dtype=float)
        oo=np.zeros(len(rows));assigned=np.zeros(len(rows),dtype=bool)
        for fold in range(5):
            val=np.asarray([r["split"]=="train" and folds.get(r["group"])==fold for r in rows])
            h=joint_head(x,y,all_pairs,train&~val)
            oo[val]=logits(h,x[val]);assigned[val]=True
        if not np.array_equal(assigned,train):
            raise ValueError("Incomplete MiniLM OOF predictions")
        best,grid=choose_mixture(surface[train,i],oo[train],y[train],train_rows,tp)
        a=best["minilmWeight"]
        h=joint_head(x,y,all_pairs,train)
        transformer=logits(h,x)
        combined=(1-a)*surface[:,i]+a*transformer
        heads[k]={"minilm":h,"minilmWeight":a,"surfaceWeight":1-a}
        oof[k]={"surface":surface[train,i].tolist(),"minilm":oo[train].tolist()}
        report[k]={"selected":best,"grid":grid,"holdout":{}}
        for name,z in [("surface",surface[:,i]),("minilm",transformer),("ensemble",combined)]:
            groups={}
            for subset in ("original","added","all"):
                mask=np.asarray([r["split"]=="holdout" and (subset=="all" or (r["text"] in old)==(subset=="original")) for r in rows])
                pm=mask[left]&mask[right]
                py=(np.sign(y[left[pm]]-y[right[pm]])+1)/2
                groups[subset]={"ordinal":ordinal_metrics(z[mask],y[mask]),"preferences":pair_metrics(z[left[pm]]-z[right[pm]],py)}
            report[k]["holdout"][name]=groups
    return heads,report,oof

def main():
    p=argparse.ArgumentParser(description=__doc__)
    for key in ("labels","original-labels","surface","onnx","tokenizer","output","report","oof"):
        p.add_argument("--"+key,required=True)
    a=p.parse_args()
    data,original=read(a.labels),read(a.original_labels)
    rows,old=validate_labels(data),validate_labels(original)
    surface=read(a.surface)
    if surface["labelsSha256"]!=sha256(a.labels):
        raise ValueError("Surface labels checksum mismatch")
    sx=load_surface(rows,surface)
    encoder=FrozenMiniLM(a.onnx,a.tokenizer)
    x=encoder.encode([r["text"] for r in rows])["sentence"]
    heads,metrics,oof=fit_ensemble(rows,old,x,sx)
    provenance={**encoder.provenance,"labelsSha256":sha256(a.labels),"originalLabelsSha256":sha256(a.original_labels),
                "surfaceOOFSha256":sha256(a.surface),"builderSha256":sha256(__file__),"folds":surface["folds"]}
    warning="Group-cross-fitted mixture of illustrative labels. Previously examined holdout is not fresh external evidence; no human memory measurement or default promotion."
    write(a.output,{"schema":"BFL-specialist-ensemble/0","provenance":provenance,"training":TRAINING,
                    "surfaceModel":surface["model"],"heads":heads,"warning":warning})
    write(a.oof,{"schema":"BFL-ensemble-oof/0","labelsSha256":provenance["labelsSha256"],
                 "texts":[r["text"] for r in rows if r["split"]=="train"],"logits":oof})
    report={"schema":"BFL-specialist-ensemble-report/0","provenance":provenance,"modelSha256":sha256(a.output),
            "criteria":metrics,"warning":warning}
    write(a.report,report)
    print(json.dumps({"schema":report["schema"],"criteria":{k:{"selected":v["selected"],
         "heldout":{m:{"pairAccuracy":g["all"]["preferences"]["accuracy"],"logLoss":g["all"]["preferences"]["logLoss"],
                       "mae":g["all"]["ordinal"]["mae"]} for m,g in v["holdout"].items()}} for k,v in metrics.items()},
         "warning":warning},indent=2,allow_nan=False))

if __name__=="__main__":
    main()
