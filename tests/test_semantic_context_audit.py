import importlib.util
from pathlib import Path
import unittest

path=Path(__file__).resolve().parents[1]/"experiments/mnemonic/audit-semantic-context.py"
spec=importlib.util.spec_from_file_location("context_audit",path)
a=importlib.util.module_from_spec(spec)
spec.loader.exec_module(a)


def score(v,u=0):
    s={k:0.0 for k in a.SCORE_KEYS}
    s.update(semanticDistinctiveness=v,unparsedFraction=u)
    return s


def row(rr=.2,rc=.3,cr=.4,cc=.6,u=0,same=False):
    return dict(rr=score(rr),rc=score(rc,u),cr=score(cr),cc=score(cc),sameText=same,
                coherenceReference=.5,coherenceCandidate=.5)


class ContextAuditTests(unittest.TestCase):
    def test_attribution(self):
        d,t,g,i=a.decompose(row())
        self.assertAlmostEqual(d,.4)
        self.assertAlmostEqual(t,.25)
        self.assertAlmostEqual(g,.15)
        self.assertAlmostEqual(i,.1)
        self.assertAlmostEqual(d,t+g)

    def test_missing_support_not_zero(self):
        r=row(u=.2)
        x=a.summarize_rows([r])
        self.assertEqual(x["commonSupport"],0)
        self.assertIsNone(x["grammarEffect"])
        self.assertIsNone(x["textEffect"])
        self.assertAlmostEqual(x["nativeDelta"],.4)
        self.assertEqual(x["referenceTextRejectedByCandidate"],1)
        both=a.summarize_rows([r,row()])
        self.assertEqual(both["commonSupport"],1)
        self.assertAlmostEqual(both["textEffect"],.25)

    def test_same_text(self):
        x=a.summarize_rows([row(.2,.3,.2,.3,same=True)])
        self.assertEqual(x["sameText"],1)
        self.assertEqual(x["textEffect"],0)
        self.assertAlmostEqual(x["grammarEffect"],.1)
        with self.assertRaises(ValueError):
            a.decompose(row(same=True))

    def test_invalid(self):
        r=row()
        r["rr"]["unparsedFraction"]=.1
        with self.assertRaises(ValueError):
            a.decompose(r)
        r=row()
        r["cc"]["semanticDistinctiveness"]=float("nan")
        with self.assertRaises(ValueError):
            a.decompose(r)

    def test_weighting_and_null_correlation(self):
        x=a.summarize_rows([row(),row(u=.1)])
        y=a.summarize_rows([row(.2,.4,.3,.6),row(.2,.4,.3,.6)])
        z=a.summarize_candidates([dict(localGain=.1,byWidth={"32":x,"33":x}),
                                  dict(localGain=.2,byWidth={"32":y,"33":y})])["32"]
        self.assertEqual(z["n"],4)
        self.assertEqual(z["commonSupport"],3)
        self.assertAlmostEqual(z["textEffect"],(x["textEffect"]+2*y["textEffect"])/3)
        q=a.summarize_rows([row(u=.1)])
        null=a.summarize_candidates([dict(localGain=.1,byWidth={"32":q,"33":q})])["32"]
        self.assertIsNone(null["textEffect"])
        self.assertIsNone(null["localTextEffectCorrelation"])
        self.assertEqual(len(set(a.fixture_hashes().values())),2)


if __name__=="__main__":
    unittest.main()
