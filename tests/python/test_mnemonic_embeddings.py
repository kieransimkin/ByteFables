import sys
from pathlib import Path
import unittest
sys.path.insert(0, str(Path(__file__).resolve().parents[2] / "experiments" / "mnemonic"))
from semantic_embeddings import project, read_vocabulary
from io import StringIO

class EmbeddingTests(unittest.TestCase):
    def test_projection_deterministic_and_shared_features(self):
        docs = {"wolf": ["lex:animal", "hyp:canine"], "fox": ["hyp:canine", "lex:animal"], "blank": []}
        a = project(docs)
        self.assertEqual(a, project(dict(reversed(list(docs.items())))))
        self.assertEqual(a["wolf"], a["fox"])
        self.assertNotIn("blank", a)
        self.assertEqual(len(a["wolf"]), 64)
        self.assertTrue(all(-127 <= v <= 127 for v in a["wolf"]))

    def test_vocabulary_canonical(self):
        self.assertEqual(read_vocabulary(StringIO("fox\nwolf\n")), ["fox", "wolf"])
        for raw in ["wolf\nfox\n", "fox\nfox\n", "Fox\n", ""]:
            with self.assertRaises(ValueError):
                read_vocabulary(StringIO(raw))

if __name__ == "__main__":
    unittest.main()
