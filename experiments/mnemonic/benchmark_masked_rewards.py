"""Evaluate literal and personification-aware masked-language scores.

All data are public policy-labelled minimal pairs; the previously examined
holdout remains fixed, but is not new independent human validation.
"""
import argparse
import importlib.metadata
import json
from pathlib import Path
import numpy as np
from pretrained_reward import validate_context, parse_triple, fit_linear, logits, pair_metrics, sha256
from benchmark_pretrained_rewards import lemma_summary
from masked_language_reward import FrozenMaskedLM,summarize_scores

def read(path):
    return json.loads(Path(path).read_text(encoding="utf-8"))
def write(path,data):
    Path(path).write_text(json.dumps(data,sort_keys=True,separators=(",",":"),allow_nan=False)+"\n",encoding="utf-8")

def features_for(texts,model):
    triples=[parse_triple(s) for s in texts]
    # Removing the unusual inanimate subject is intentional for absurdity:
    # score the action-object link without punishing creative personification.
    # Apply the SAME generic human subject to both literal and absurd pairs.
    actual=model.score(texts)
    neutral_text=sorted({"The "+t[2]+"." for t in triples})
    neutral=dict(zip(neutral_text,model.score(neutral_text,target_only=True)))
    generic_text=sorted({"People "+t[1]+" "+t[2]+"." for t in triples})
    generic=dict(zip(generic_text,model.score(generic_text,target_only=True)))
    out=[]
    for words,t in zip(actual,triples):
        a=summarize_scores(words)
        n=summarize_scores(neutral["The "+t[2]+"."])
        g=summarize_scores(generic["People "+t[1]+" "+t[2]+"."])
        if not a["targetPieces"]==n["targetPieces"]==g["targetPieces"]:
            raise ValueError("Target tokenisation changed across contexts")
        out.append({"wholeWordMean":a["wordMean"],"wholePieceMean":a["pieceMean"],
                    "actualTargetMean":a["targetMean"],"neutralTargetMean":n["targetMean"],
                    "genericTargetMean":g["targetMean"],
                    "actualContextLift":a["targetMean"]-n["targetMean"],
                    "genericContextLift":g["targetMean"]-n["targetMean"],
                    "targetPieces":a["targetPieces"]})
    return out

def evaluate(rows,features,texts,previous):
    idx={s:i for i,s in enumerate(texts)}
    left,right=([idx[r[k]] for r in rows] for k in ("left","right"))
    y=np.asarray([r["choice"]=="left" for r in rows],dtype=float)
    train=np.asarray([r["split"]=="train" for r in rows])
    names=("neutralTargetMean","actualTargetMean","genericTargetMean","actualContextLift","genericContextLift","wholeWordMean","wholePieceMean")
    raw=np.asarray([[f[k] for k in names] for f in features],dtype=float)
    x=(raw[left]-raw[right])/10
    # Single fixed trained combination of the unsupervised features.
    # The prior MiniLM and masked scores are also combined in a regularised
    # linear head. No post-hoc choice based on the heldout performance.
    mini=np.asarray(previous["logitDifferences"]["sentence-plus-target"],dtype=float)
    if mini.shape!=y.shape or not np.all(np.isfinite(mini)):
        raise ValueError("Invalid MiniLM comparison vector")
    # Full-fit MiniLM training predictions are not out-of-fold, so do NOT
    # train a stacker on these. Report a predeclared equal fixed blend only.
    heads={"masked-linear":fit_linear(x[train],y[train])}
    pred={k:raw[left,i]-raw[right,i] for i,k in enumerate(names)}
    pred["masked-linear"]=logits(heads["masked-linear"],x)
    # A heuristic fixed blend, not calibrated probability averaging.
    pred["fixed-minilm-masked-blend"]=.5*mini+.5*pred["masked-linear"]
    metrics={}
    for name,z in pred.items():
        metrics[name]={}
        for split in ("train","holdout"):
            metrics[name][split]={}
            for kind in ("all","original","reciprocal"):
                select=[i for i,r in enumerate(rows) if r["split"]==split and (kind=="all" or r["kind"]==kind)]
                metrics[name][split][kind]={**pair_metrics(z[select],y[select],[rows[i]["block"] for i in select]),
                    **lemma_summary(z[select],y[select],[rows[i] for i in select])}
    return heads,metrics,{k:v.tolist() for k,v in pred.items()}

def main():
    p=argparse.ArgumentParser(description=__doc__)
    for k in ("dataset","minilm-predictions","onnx","tokenizer","report","features","model"):
        p.add_argument("--"+k,required=True)
    a=p.parse_args()
    rows=validate_context(read(a.dataset))
    previous=read(a.minilm_predictions)
    if previous.get("schema")!="BFL-pretrained-context-predictions/0" or previous.get("datasetSha256")!=sha256(a.dataset):
        raise ValueError("MiniLM dataset checksum mismatch")
    model=FrozenMaskedLM(a.onnx,a.tokenizer)
    texts=sorted({r[k] for r in rows for k in ("left","right")})
    features=features_for(texts,model)
    heads,metrics,pred=evaluate(rows,features,texts,previous)
    provenance={**model.provenance,"datasetSha256":sha256(a.dataset),"minilmPredictionsSha256":sha256(a.minilm_predictions),
        "builderSha256":sha256(__file__),"scorerSha256":sha256(Path(__file__).with_name("masked_language_reward.py")),
        "dependencies":{k:importlib.metadata.version(k) for k in ("numpy","onnxruntime","tokenizers")}}
    warning="Pseudo-log-likelihoods are not sentence probabilities. Generic actor and neutral-target lift are heuristics; natural unusual language may score poorly. Policy-derived labels, previously examined holdout, no human recall or automatic promotion."
    write(a.model,{"schema":"BFL-masked-reward/0","provenance":provenance,
        "featureOrder":["neutralTargetMean","actualTargetMean","genericTargetMean","actualContextLift","genericContextLift","wholeWordMean","wholePieceMean"],
        "featureScale":10,"heads":heads,"warning":warning})
    write(a.features,{"schema":"BFL-masked-evidence/0","provenance":provenance,
        "sentences":[{"text":t,**f} for t,f in zip(texts,features)],"logitDifferences":pred})
    result={"schema":"BFL-masked-evaluation/0","provenance":provenance,"modelSha256":sha256(a.model),
            "sentences":len(texts),"pairs":len(rows),"metrics":metrics,"warning":warning}
    write(a.report,result)
    print(json.dumps({"schema":result["schema"],"sentences":len(texts),"pairs":len(rows),
        "heldout":{k:{"all":v["holdout"]["all"],"reciprocal":v["holdout"]["reciprocal"]} for k,v in metrics.items()},
        "warning":warning},indent=2,allow_nan=False))

if __name__=="__main__":
    main()
