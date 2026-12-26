"""Frozen MiniLM representations and regularised public-research linear heads.

No network access in inference, no pickle or remote model code, no fine-tuning
the transformer. No candidate program has access to the encoder or scores.
"""
import hashlib
import json
import math
import re
from pathlib import Path
import numpy as np

MODEL_ID = "sentence-transformers/all-MiniLM-L6-v2"
REVISION = "1110a243fdf4706b3f48f1d95db1a4f5529b4d41"
MODEL_SHA256 = "6fd5d72fe4589f189f8ebc006442dbb529bb7ce38f8082112682524616046452"
DIM = 384
TRAINING = {"epochs": 400, "learningRate": 0.5, "l2": 0.01}
CRITERIA = ("cool", "absurd", "diligent", "vivid", "coherent", "rhythm")

def sha256(path):
    h = hashlib.sha256()
    with Path(path).open("rb") as f:
        for chunk in iter(lambda: f.read(1024*1024), b""):
            h.update(chunk)
    return h.hexdigest()

def unit_rows(x):
    x = np.asarray(x, dtype=np.float64)
    n = np.linalg.norm(x, axis=1, keepdims=True)
    if not np.all(np.isfinite(x)) or np.any(n <= 1e-12):
        raise ValueError("Invalid or empty representation")
    return x/n

def sigmoid(z):
    return 1/(1+np.exp(-np.clip(z, -40, 40)))

def fit_linear(x, y, *, intercept=False, weights=None):
    """Fixed full-batch convex logistic fit; no holdout-dependent stopping."""
    x, y = np.asarray(x, dtype=np.float64), np.asarray(y, dtype=np.float64)
    if x.ndim != 2 or not len(x) or y.shape != (len(x),) or np.any(~np.isfinite(x)) or np.any(~np.isfinite(y)) or np.any((y<0)|(y>1)):
        raise ValueError("Invalid training matrix")
    importance = np.ones(len(x)) if weights is None else np.asarray(weights, dtype=np.float64)
    if importance.shape != y.shape or np.any(~np.isfinite(importance)) or np.any(importance<0) or importance.sum()<=0:
        raise ValueError("Invalid training weights")
    importance = importance/importance.sum()
    w = np.zeros(x.shape[1], dtype=np.float64)
    b = 0.
    for _ in range(TRAINING["epochs"]):
        err = importance*(sigmoid(x@w+b)-y)
        w -= TRAINING["learningRate"]*(x.T@err+TRAINING["l2"]*w)
        if intercept:
            b -= TRAINING["learningRate"]*err.sum()
    return {"weights":w.tolist(), "bias":float(b)}

def logits(head,x):
    return np.asarray(x,dtype=np.float64)@np.asarray(head["weights"],dtype=np.float64)+head["bias"]

def pair_metrics(z,y,blocks=None):
    z,y=np.asarray(z,dtype=np.float64),np.asarray(y,dtype=np.float64)
    if not len(z):
        return {"pairs":0,"decisive":0,"correct":0,"accuracy":None,"logLoss":None,"coveredBlocks":0,"bothCorrect":0,"blockAccuracy":None}
    if z.shape!=y.shape or np.any(~np.isfinite(z)) or np.any(~np.isfinite(y)) or np.any((y<0)|(y>1)):
        raise ValueError("Invalid pair metrics")
    decisive=y!=.5
    correct=decisive & (((y==1)&(z>1e-10))|((y==0)&(z < -1e-10)))
    groups={}
    if blocks is not None:
        for b,ok in zip(blocks,correct):
            if b is not None:
                groups.setdefault(b,[]).append(bool(ok))
    complete=[v for v in groups.values() if len(v)==2]
    both=sum(all(v) for v in complete)
    return {"pairs":len(z),"decisive":int(decisive.sum()),"correct":int(correct.sum()),
            "accuracy":float(correct.sum()/decisive.sum()) if decisive.any() else None,
            "logLoss":float(np.mean(np.logaddexp(0,z)-y*z)),
            "coveredBlocks":len(complete),"bothCorrect":both,"blockAccuracy":both/len(complete) if complete else None}

def ordinal_metrics(z,y):
    p=sigmoid(np.asarray(z));y=np.asarray(y)
    actual=y>=.75;pred=p>=.75
    pos,neg=actual.sum(),(~actual).sum()
    return {"n":len(y),"mae":float(np.mean(np.abs(p-y))),"accuracy":float(np.mean(actual==pred)),
            "balancedAccuracy":float(((pred&actual).sum()/pos+((~pred)&(~actual)).sum()/neg)/2) if pos and neg else None}

def parse_triple(text):
    if not isinstance(text,str) or not re.fullmatch(r"[A-Z][a-z]* [a-z]+ [a-z]+\.",text):
        raise ValueError("Expected three-word canonical contrast")
    return text[:-1].lower().split(" ")

def validate_context(data):
    if data.get("schema")!="BFL-contextual-contrasts/0" or not data.get("provenance"):
        raise ValueError("Invalid contextual dataset")
    rows=data["rows"]
    if not rows or len(rows)>20000:
        raise ValueError("Invalid contextual row count")
    splits,seen,blocks={},set(),{}
    for r in rows:
        a,b=parse_triple(r["left"]),parse_triple(r["right"])
        if a[:2]!=b[:2] or a[2]==b[2] or r["verb"]!=a[1] or not re.fullmatch("[a-z]+",r["lemma"]) or r["choice"] not in ("left","right") or r["split"] not in ("train","holdout"):
            raise ValueError("Invalid target contrast")
        if splits.setdefault(r["lemma"],r["split"])!=r["split"]:
            raise ValueError("Verb lemma leakage")
        k=(a[0],a[1],*sorted([a[2],b[2]]))
        if k in seen:
            raise ValueError("Duplicate contrast")
        seen.add(k)
        if r["kind"]=="reciprocal" and isinstance(r["block"],str) and r["block"]:
            good,bad=(a,b) if r["choice"]=="left" else (b,a)
            blocks.setdefault(r["block"],[]).append((r,good,bad))
        elif r["kind"]!="original" or r["block"] is not None:
            raise ValueError("Invalid contrast block")
    for pair in blocks.values():
        if len(pair)!=2:
            raise ValueError("Incomplete reciprocal block")
        (r,a,b),(s,c,d)=pair
        if r["split"]!=s["split"] or r["lemma"]==s["lemma"] or a[0]!=c[0] or a[2]!=d[2] or b[2]!=c[2]:
            raise ValueError("Invalid reciprocal block")
    if set(splits.values())!={"train","holdout"}:
        raise ValueError("Missing contextual split")
    return rows

def validate_labels(data):
    if tuple(data.get("criteria",[]))!=CRITERIA:
        raise ValueError("Unexpected quality rubric")
    groups,texts={},set()
    rows=data["rows"]
    if not rows or len(rows)>10000:
        raise ValueError("Invalid quality labels")
    for r in rows:
        t=r["text"]
        if not isinstance(t,str) or not t.strip() or len(t)>512 or not r["source"] or not r["group"] or r["split"] not in ("train","holdout"):
            raise ValueError("Invalid quality row")
        if groups.setdefault(r["group"],r["split"])!=r["split"]:
            raise ValueError("Quality group leakage")
        k=" ".join(t.lower().split())
        if k in texts:
            raise ValueError("Duplicate quality text")
        texts.add(k)
        if set(r["ratings"])!=set(CRITERIA) or any(type(x)!=int or x<0 or x>4 for x in r["ratings"].values()):
            raise ValueError("Invalid ordinal rating")
    if set(groups.values())!={"train","holdout"}:
        raise ValueError("Missing quality split")
    return rows

class FrozenMiniLM:
    """CPU ONNX token encoder with explicitly pinned weights.

    Only local paths are accepted. Tokenizer uses the same pinned repository
    revision; its observed digest is recorded. Batch size/threads are fixed
    in the benchmark. Token offsets let us isolate the final target word.
    """
    def __init__(self, model, tokenizer, threads=2):
        import onnxruntime as ort
        from tokenizers import Tokenizer
        if sha256(model)!=MODEL_SHA256:
            raise ValueError("Pretrained ONNX checksum mismatch")
        self.tokenizer=Tokenizer.from_file(str(tokenizer))
        pad=self.tokenizer.token_to_id("[PAD]")
        if pad is None:
            raise ValueError("Missing BERT pad token")
        self.tokenizer.enable_padding(pad_id=pad,pad_token="[PAD]")
        self.tokenizer.enable_truncation(max_length=128)
        opts=ort.SessionOptions()
        opts.intra_op_num_threads=threads
        opts.inter_op_num_threads=1
        opts.execution_mode=ort.ExecutionMode.ORT_SEQUENTIAL
        self.session=ort.InferenceSession(str(model),sess_options=opts,providers=["CPUExecutionProvider"])
        self.inputs={i.name for i in self.session.get_inputs()}
        if not {"input_ids","attention_mask"}<=self.inputs or not self.inputs<={"input_ids","attention_mask","token_type_ids"}:
            raise ValueError("Unexpected pretrained model inputs")
        if "last_hidden_state" not in {o.name for o in self.session.get_outputs()}:
            raise ValueError("Unexpected pretrained model output")
        self.provenance={"id":MODEL_ID,"revision":REVISION,"onnxSha256":MODEL_SHA256,
                         "tokenizerSha256":sha256(tokenizer),"provider":"CPUExecutionProvider",
                         "dimension":DIM,"maxTokens":128,"threads":threads}
    def encode(self,texts,*,target=False,batch_size=32):
        texts=list(texts)
        if not texts or any(not isinstance(t,str) or not t.strip() or len(t)>512 or not t.isascii() for t in texts):
            raise ValueError("Expected bounded public ASCII text")
        means,targets=[],[]
        for start in range(0,len(texts),batch_size):
            batch=texts[start:start+batch_size]
            es=self.tokenizer.encode_batch(batch)
            inp={"input_ids":np.asarray([e.ids for e in es],dtype=np.int64),
                 "attention_mask":np.asarray([e.attention_mask for e in es],dtype=np.int64),
                 "token_type_ids":np.asarray([e.type_ids for e in es],dtype=np.int64)}
            for text,e in zip(batch,es):
                if max((b for a,b in e.offsets),default=0)<len(text.rstrip()):
                    raise ValueError("Truncated input")
            h=self.session.run(["last_hidden_state"],{k:v for k,v in inp.items() if k in self.inputs})[0]
            if h.ndim!=3 or h.shape[:2]!=inp["input_ids"].shape or h.shape[2]!=DIM or np.any(~np.isfinite(h)):
                raise ValueError("Unexpected encoder tensor")
            mask=inp["attention_mask"][:,:,None]
            means.extend((h*mask).sum(1)/mask.sum(1))
            if target:
                for i,(text,e) in enumerate(zip(batch,es)):
                    # Exactly the final target span; include all its subwords.
                    m=re.search(r"[a-zA-Z]+(?=\.$)",text)
                    if not m:
                        raise ValueError("Missing final word")
                    ids=[j for j,(a,b) in enumerate(e.offsets) if b>a and a<m.end() and b>m.start() and e.attention_mask[j]]
                    if not ids or min(e.offsets[j][0] for j in ids)!=m.start() or max(e.offsets[j][1] for j in ids)!=m.end():
                        raise ValueError("Incomplete target token span")
                    targets.append(h[i,ids].mean(0))
        result={"sentence":unit_rows(means)}
        if target:
            result["contextual-target"]=unit_rows(targets)
        return result
