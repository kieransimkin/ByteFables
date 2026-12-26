"""Local frozen DistilBERT masked-word scores for public lexical research.

Word-internal left-to-right masking follows Kauf and Ivanova (ACL 2023).
These pseudo-log-likelihoods are NOT calibrated sentence probabilities.
"""
import re
import numpy as np
from pretrained_reward import sha256

MODEL_ID="Xenova/distilbert-base-uncased"
REVISION="395d67c8125b32d0ff69f3889b7fbeb51105da75"
MODEL_SHA256="52ff4db0aaa896d9af790a1464373a77923dcd27d0479859f429598c888d8b09"
MAX_TOKENS=128

def word_spans(text, offsets):
    """Map every ASCII lexical word to all its complete subtoken positions."""
    groups=[]
    for m in re.finditer(r"[a-zA-Z]+",text):
        ids=[i for i,(a,b) in enumerate(offsets) if b>a and a<m.end() and b>m.start()]
        if not ids or min(offsets[i][0] for i in ids)!=m.start() or max(offsets[i][1] for i in ids)!=m.end():
            raise ValueError("Incomplete lexical word tokenisation")
        if any(offsets[i][0]<m.start() or offsets[i][1]>m.end() for i in ids):
            raise ValueError("Token spans multiple words")
        groups.append(ids)
    if not groups:
        raise ValueError("No words")
    return groups

def masked_variants(ids, groups, mask_id):
    """Yield (masked input, position, original token, word index).
    
    Mask the current subtoken and every later subtoken of the same word;
    the rest of the sentence, including earlier pieces, remains unchanged.
    """
    for w,positions in enumerate(groups):
        if not positions or sorted(set(positions))!=positions:
            raise ValueError("Invalid token group")
        for k,i in enumerate(positions):
            if not 0<=i<len(ids):
                raise ValueError("Invalid masked position")
            masked=list(ids)
            for j in positions[k:]:
                masked[j]=mask_id
            yield masked,i,ids[i],w

def selected_logprobs(logits, positions, originals):
    z=np.asarray(logits)
    if z.ndim!=3 or len(z)!=len(positions) or len(z)!=len(originals):
        raise ValueError("Unexpected masked model output")
    selected=z[np.arange(len(z)),positions,:].astype(np.float64)
    if np.any(~np.isfinite(selected)) or np.any(np.asarray(originals)<0) or np.any(np.asarray(originals)>=selected.shape[1]):
        raise ValueError("Invalid masked logits or token IDs")
    m=selected.max(axis=1)
    return selected[np.arange(len(z)),originals]-m-np.log(np.exp(selected-m[:,None]).sum(axis=1))

class FrozenMaskedLM:
    def __init__(self, model, tokenizer, threads=2):
        from tokenizers import Tokenizer
        import onnxruntime as ort
        if sha256(model)!=MODEL_SHA256:
            raise ValueError("Masked ONNX weight checksum mismatch")
        self.tok=Tokenizer.from_file(str(tokenizer))
        self.mask=self.tok.token_to_id("[MASK]")
        self.pad=self.tok.token_to_id("[PAD]")
        self.unk=self.tok.token_to_id("[UNK]")
        if any(x is None for x in (self.mask,self.pad,self.unk)):
            raise ValueError("Missing special tokens")
        self.tok.no_padding()
        self.tok.enable_truncation(max_length=MAX_TOKENS)
        opts=ort.SessionOptions()
        opts.intra_op_num_threads=threads
        opts.inter_op_num_threads=1
        opts.execution_mode=ort.ExecutionMode.ORT_SEQUENTIAL
        self.session=ort.InferenceSession(str(model),sess_options=opts,providers=["CPUExecutionProvider"])
        self.inputs={i.name for i in self.session.get_inputs()}
        if not {"input_ids","attention_mask"}<=self.inputs or not self.inputs<={"input_ids","attention_mask","token_type_ids"}:
            raise ValueError("Unexpected masked model inputs")
        if "logits" not in {o.name for o in self.session.get_outputs()}:
            raise ValueError("Expected masked-vocabulary logits")
        self.provenance={"id":MODEL_ID,"revision":REVISION,"onnxSha256":MODEL_SHA256,
            "tokenizerSha256":sha256(tokenizer),"provider":"CPUExecutionProvider",
            "threads":threads,"maxTokens":MAX_TOKENS,"masking":"within-word-left-to-right"}

    def score(self,texts,*,target_only=False,batch_size=32):
        """Return per-word sums/counts for the last word or all words."""
        texts=list(texts)
        if not texts or len(texts)>20000 or not 1<=batch_size<=64:
            raise ValueError("Invalid batch")
        scores=[]
        pending=[]
        def flush():
            if not pending:
                return
            n=max(len(p[0]) for p in pending)
            ids=np.asarray([p[0]+[self.pad]*(n-len(p[0])) for p in pending],dtype=np.int64)
            attention=np.asarray([[1]*len(p[0])+[0]*(n-len(p[0])) for p in pending],dtype=np.int64)
            feeds={"input_ids":ids,"attention_mask":attention,"token_type_ids":np.zeros_like(ids)}
            logits=self.session.run(["logits"],{k:v for k,v in feeds.items() if k in self.inputs})[0]
            values=selected_logprobs(logits,[p[1] for p in pending],[p[2] for p in pending])
            for p,lp in zip(pending,values):
                item=scores[p[3]][p[4]]
                item["logprob"]+=float(lp);item["pieces"]+=1
            pending.clear()
        for i,text in enumerate(texts):
            if not isinstance(text,str) or not re.fullmatch(r"[A-Za-z]+(?: [A-Za-z]+)*\.",text) or len(text)>512:
                raise ValueError("Expected bounded public canonical sentence")
            e=self.tok.encode(text)
            if max((b for a,b in e.offsets),default=0)<len(text) or self.unk in e.ids:
                raise ValueError("Truncated or unknown token")
            groups=word_spans(text,e.offsets)
            if target_only:
                groups=groups[-1:]
            scores.append([{"logprob":0.,"pieces":0} for _ in groups])
            for masked,pos,token,w in masked_variants(e.ids,groups,self.mask):
                pending.append((masked,pos,token,i,w))
                if len(pending)==batch_size:
                    flush()
        flush()
        if any(not item["pieces"] for row in scores for item in row):
            raise ValueError("Unscored word")
        return scores

def summarize_scores(words):
    total=sum(w["logprob"] for w in words)
    pieces=sum(w["pieces"] for w in words)
    return {"wordMean":total/len(words),"pieceMean":total/pieces,
            "targetSum":words[-1]["logprob"],"targetMean":words[-1]["logprob"]/words[-1]["pieces"],
            "targetPieces":words[-1]["pieces"]}
