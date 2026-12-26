"""No corpus downloads needed for deterministic adapter and model tests."""
import importlib.util
from pathlib import Path
import unittest

ROOT = Path(__file__).resolve().parents[2] / "experiments" / "mnemonic"


def load(name):
    spec = importlib.util.spec_from_file_location(name, ROOT / (name + ".py"))
    module = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(module)
    return module


pron = load("pronunciation")
sem = load("semantic_lexicon")


class MnemonicLexicalTests(unittest.TestCase):
    def test_phone_distance(self):
        self.assertTrue(pron.close(("K", "AE", "T"), ("B", "AE", "T")))
        self.assertTrue(pron.close(("K", "AE", "T"), ("K", "AE", "T", "S")))
        self.assertFalse(pron.close(("K", "AE", "T"), ("B", "IH", "T")))

    def test_phonetic_audit_alternatives_and_missing(self):
        d = {"before": [["B", "IH0", "F", "AO1", "R"]], "after": [["AE1", "F", "T", "ER0"]],
             "bat": [["B", "AE1", "T"]], "cat": [["K", "AE1", "T"]], "kat": [["K", "AE0", "T"]],
             "elephant": [["EH1", "L", "AH0", "F", "AH0", "N", "T"]]}
        m = pron.audit(list(d) + ["missing"], d, "fixture", "fixture")
        self.assertEqual(m["missing"], ["missing"])
        self.assertEqual(m["nearExcluded"], ["cat", "kat"])
        self.assertEqual(m["exactHomophoneGroups"], [["cat", "kat"]])
        self.assertEqual(m["shortExcluded"], ["elephant", "missing"])

    def test_semantic_centroid_abstention_and_lemma_folds(self):
        def row(word, lemma, features, tags):
            return {"role": "nouns", "word": word, "tags": tags,
                    "evidence": {"lemma": lemma, "features": features}}
        rows = [row("cats", "cat", ["hyp:animal", "syn:cat"], ["animal"]),
                row("dogs", "dog", ["hyp:animal", "syn:dog"], ["animal"]),
                row("boats", "boat", ["hyp:vehicle", "syn:boat"], ["vehicle"])]
        model = sem.fit(rows)
        self.assertEqual(sem.predict(model, "nouns", {"features": ["hyp:animal"]})[0]["tag"], "animal")
        self.assertEqual(sem.predict(model, "nouns", {"features": ["unknown"]}), [])
        self.assertEqual(sem.fold(rows[0]), sem.fold(row("cat", "cat", [], [])))
        self.assertEqual(sum(r["n"] for r in sem.evaluate(rows).values()), len(rows))


if __name__ == "__main__":
    unittest.main()
