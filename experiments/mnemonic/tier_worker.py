"""Persistent, local, bounded second-tier research scorer.

The trusted host sends only generated public synthetic sentences. No BFL
program, entropy or decoder execution enters this process.
"""
import argparse
import importlib.metadata
import json
import re
import sys
from pathlib import Path
import numpy as np
from pretrained_reward import FrozenMiniLM, CRITERIA, DIM, sha256, logits, sigmoid
from masked_language_reward import FrozenMaskedLM
from benchmark_masked_rewards import features_for

FEATURES=["neutralTargetMean","actualTargetMean","genericTargetMean","actualContextLift","genericContextLift","wholeWordMean","wholePieceMean"]
MAX_BATCH=256
MAX_LINE=1024*1024

def read(path):
    return json.loads(Path(path).read_text(encoding="utf-8"))

def head_valid(head,dim):
    return (isinstance(head,dict) and isinstance(head.get("weights"),list)
        and len(head["weights"])==dim and np.all(np.isfinite(head["weights"]))
        and isinstance(head.get("bias"),(int,float)) and np.isfinite(head["bias"]))

def validate_texts(values,triples=False):
    if not isinstance(values,list) or len(values)>MAX_BATCH:
        raise ValueError("Invalid tier request size")
    pattern=r"[A-Z][a-z]*(?: [a-z]+){2}\." if triples else r"[A-Z][a-z]*(?: [a-z]+)*\."
    if any(not isinstance(s,str) or len(s)>512 or not re.fullmatch(pattern,s) for s in values):
        raise ValueError("Invalid canonical research sentence")
    if sorted(set(values))!=values:
        raise ValueError("Tier batch must be sorted and unique")
    return values

def evaluate(request,encoder,ensemble,masked=None,masked_manifest=None):
    if request.get("schema")!="BFL-tier-request/0" or type(request.get("id"))!=int or request["id"]<1:
        raise ValueError("Invalid tier request")
    texts=validate_texts(request["sentences"])
    triples=validate_texts(request["triples"],True)
    if triples and masked is None:
        raise ValueError("Masked scorer not enabled")
    if texts:
        x=encoder.encode(texts)["sentence"]
        z=np.column_stack([logits(ensemble["heads"][k]["minilm"],x) for k in CRITERIA])
        if not np.all(np.isfinite(z)):
            raise ValueError("Nonfinite specialist logits")
        mini=np.round(z,6).tolist()
    else:
        mini=[]
    if triples:
        f=features_for(triples,masked)
        x=np.asarray([[r[k] for k in FEATURES] for r in f])/10
        # Pairwise-trained head has no calibrated absolute threshold.
        # This is an explicitly bounded proxy, not a probability of grammar.
        m=sigmoid(logits(masked_manifest["heads"]["masked-linear"],x))
        if not np.all(np.isfinite(m)):
            raise ValueError("Nonfinite masked evidence")
        scores=np.round(m,8).tolist()
    else:
        scores=[]
    return {"schema":"BFL-tier-response/0","id":request["id"],"minilm":mini,"masked":scores}

def emit(value):
    print(json.dumps(value,separators=(",",":"),sort_keys=True,allow_nan=False),flush=True)

def main():
    p=argparse.ArgumentParser(description=__doc__)
    for k in ("ensemble","onnx","tokenizer"):
        p.add_argument("--"+k,required=True)
    for k in ("masked-model","masked-onnx","masked-tokenizer"):
        p.add_argument("--"+k)
    p.add_argument("--threads",type=int,default=2)
    a=p.parse_args()
    if not 1<=a.threads<=16:
        raise ValueError("Invalid inference thread count")
    ensemble=read(a.ensemble)
    if ensemble.get("schema")!="BFL-specialist-ensemble/0" or set(ensemble["heads"])!=set(CRITERIA):
        raise ValueError("Invalid specialist model")
    for k,h in ensemble["heads"].items():
        if not head_valid(h["minilm"],DIM) or not 0<=h["minilmWeight"]<=1 or h["surfaceWeight"]!=1-h["minilmWeight"]:
            raise ValueError("Invalid specialist head "+k)
    encoder=FrozenMiniLM(a.onnx,a.tokenizer,threads=a.threads)
    for k in ("id","revision","onnxSha256","tokenizerSha256","dimension"):
        if encoder.provenance[k]!=ensemble["provenance"][k]:
            raise ValueError("Specialist encoder mismatch: "+k)
    flags=(a.masked_model,a.masked_onnx,a.masked_tokenizer)
    masked=mm=None
    if any(flags):
        if not all(flags):
            raise ValueError("All masked model files are required")
        mm=read(a.masked_model)
        if mm.get("schema")!="BFL-masked-reward/0" or mm.get("featureOrder")!=FEATURES or mm.get("featureScale")!=10 or not head_valid(mm["heads"]["masked-linear"],len(FEATURES)):
            raise ValueError("Invalid masked linear head")
        masked=FrozenMaskedLM(a.masked_onnx,a.masked_tokenizer,threads=a.threads)
        for k in ("id","revision","onnxSha256","tokenizerSha256","masking"):
            if masked.provenance[k]!=mm["provenance"][k]:
                raise ValueError("Masked encoder mismatch: "+k)
    emit({"schema":"BFL-tier-ready/0","ensembleSha256":sha256(a.ensemble),
        "maskedSha256":sha256(a.masked_model) if masked else None,
        "encoder":encoder.provenance,"maskedEncoder":masked.provenance if masked else None,
        "runtime":{"python":sys.version.split()[0],**{k:importlib.metadata.version(k) for k in ("numpy","onnxruntime","tokenizers")}}})
    last=0
    for line in sys.stdin:
        if len(line)>MAX_LINE:
            raise ValueError("Tier request exceeds byte budget")
        req=json.loads(line)
        if type(req.get("id"))!=int or req["id"]!=last+1:
            raise ValueError("Unexpected tier request ID")
        emit(evaluate(req,encoder,ensemble,masked,mm))
        last=req["id"]

if __name__=="__main__":
    main()
