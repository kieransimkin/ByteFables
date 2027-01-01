"""Add only evidenced missing pronunciation variants for authored opening aliases.

Do not assign artificial senses, frequency scores or phonetic guesses.
The caller still applies the unchanged hard lexical conflict selector.
"""
import re
from hashlib import sha256

def supplement_alias_phones(records, aliases, dictionary):
    receipt={}
    for word in sorted(set(aliases)):
        row=records.get(word)
        if row is None:
            receipt[word]={"status":"not-in-input"}
            continue
        prior=bool(row["phones"])
        supplied=False
        if not prior:
            variants={tuple(re.sub(r"[012]$", "", phone) for phone in seq)
                      for seq in dictionary.get(word, ()) if seq}
            variants={seq for seq in variants if all(re.fullmatch(r"[A-Z]+", p) for p in seq)}
            if variants:
                row["phones"]=variants
                supplied=True
        receipt[word]={"status":"supplemented" if supplied else "frozen-phones" if prior else "missing-pronunciation",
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
