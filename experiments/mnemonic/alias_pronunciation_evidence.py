"""Add only evidenced missing pronunciation variants for authored opening aliases.

Use established character identities as additional proper-name semantics;
retain all existing WordNet senses. Do not invent frequency scores.
The caller still applies the unchanged hard lexical conflict selector.
"""
import re
from hashlib import sha256

def supplement_alias_phones(records, aliases, dictionary, owner=None):
    owner=owner or {}
    assert set(owner)<=set(aliases)
    assert len(set(aliases.values()))==len(aliases)
    receipt={}
    for word in sorted(aliases):
        row=records.get(word)
        if row is None:
            receipt[word]={"status":"not-in-input"}
            continue
        character=aliases[word]
        assert character
        row["senses"].add("bass-ben-character:"+character)
        prior=bool(row["phones"])
        supplied=False
        if not prior:
            variants={tuple(re.sub(r"[012]$", "", phone) for phone in seq)
                      for seq in dictionary.get(word, ()) if seq}
            variants={seq for seq in variants if all(re.fullmatch(r"[A-Z]+", p) for p in seq)}
            if variants:
                row["phones"]=variants
                supplied=True
        if word in owner:
            entry=owner[word]
            assert entry["character"]==character
            variants={tuple(p.split()) for p in entry["primary"]+entry.get("screenOnly",[])}
            assert variants and all(seq and all(re.fullmatch(r"[A-Z]+", p) for p in seq) for seq in variants)
            row["phones"].update(variants)
            for comparison in entry.get("comparisonWords",[]):
                if comparison in records:
                    records[comparison]["phones"].update(variants)
                    row["phones"].update(records[comparison]["phones"])
            supplied=True
        receipt[word]={"status":"owner-confirmed" if word in owner else "supplemented" if supplied else "frozen-phones" if prior else "missing-pronunciation",
                       "character":character,
                       "ownerPronunciation":owner.get(word),
                       "phones":[" ".join(p) for p in sorted(row["phones"])],
                       "hasSemanticEvidence":bool(row["senses"]),
                       "hasPronunciation":bool(row["phones"])}
    return receipt

def alias_outcomes(receipt, selected, rejected):
    selected=set(selected)
    return {word:{**entry,"selection":"retained" if word in selected else "rejected" if word in rejected else "not-in-input",
                  "rejection":rejected.get(word)}
            for word,entry in sorted(receipt.items())}

def pinned_cmu():
    import cmudict
    from importlib.metadata import version
    assert version("cmudict")=="1.1.3"
    raw=cmudict.dict_string().encode("utf-8")
    digest=sha256(raw).hexdigest()
    assert digest=="81917843c7f44ce2b094ac63873c2c7a4cf802040792c455ba3ca406891c3d22"
    return cmudict.dict(), {"package":"cmudict","version":"1.1.3","dictionaryTextSha256":digest}

def alias_priority(words, priority, protected):
    """Strictly precede ordinary words while retaining deterministic ranking."""
    priority=priority or {}
    scale=2*max((abs(v) for v in priority.values()),default=0)+1
    return {w:priority.get(w,0)+(scale if w in protected else 0) for w in words}
