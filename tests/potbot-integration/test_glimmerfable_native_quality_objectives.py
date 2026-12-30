import importlib.util
from pathlib import Path
import unittest

path=Path(__file__).resolve().parents[2]/"experiments/mnemonic/glimmerfable-native-quality-objectives.py"
spec=importlib.util.spec_from_file_location("quality_objectives",path)
b=importlib.util.module_from_spec(spec)
spec.loader.exec_module(b)


def row(ident, coherent, absurd, diligent, statistical=-2):
    return {"id": ident, "proxies":{"coherent":coherent,"recallDistinctiveness":.4,
                "semanticDistinctiveness":.5},
            "qualityHeads":{"coherent":coherent,"absurd":absurd,"diligent":diligent},
            "arms":{a:{"meanLogProbability":statistical} for a in b._native._ranker.PILOT_ARMS}}


class QualityObjectivesTests(unittest.TestCase):
    def test_separate_objectives_and_reference_floor(self):
        cohort=[row("reference",.7,.2,.3),row("silly",.5,.9,.1),
                row("coherent-silly",.8,.6,.2),row("diligent",.7,.1,.9)]
        self.assertEqual(b.choose(cohort,"absurd")["selectedId"],"silly")
        result=b.choose(cohort,"absurd-coherence-floor")
        self.assertEqual(result["selectedId"],"coherent-silly")
        self.assertEqual(result["eligible"],3)
        self.assertAlmostEqual(result["delta"]["coherent"],.1)
        self.assertEqual(b.choose(cohort,"diligent-coherence-floor")["selectedId"],"diligent")
        self.assertEqual(b.choose(cohort,"coherent")["selectedId"],"coherent-silly")

    def test_ties_and_reference_fallback(self):
        cohort=[row("reference",.7,.2,.3),row("tie",.7,.2,.3),row("regression",.6,.9,.9)]
        result=b.choose(cohort,"absurd-coherence-floor")
        self.assertTrue(result["referenceRetained"])
        self.assertEqual(result["topTies"],2)
        self.assertTrue(all(x==0 for x in result["delta"].values()))
        self.assertEqual(b.choose(cohort,"char-3")["selectedId"],"reference")
        with self.assertRaises(ValueError):
            b.choose(cohort,"invented")

    def test_pareto_includes_ties_but_excludes_dominated(self):
        cohort=[row("reference",.7,.2,.3),row("silly",.5,.9,.1),
                row("strong",.8,.6,.8),row("tie",.8,.6,.8)]
        self.assertEqual(b.pareto(cohort,"absurd"),["silly","strong","tie"])
        self.assertEqual(b.pareto(cohort,"diligent"),["strong","tie"])

    def test_matched_cohorts_undefined_rank_and_pinned_report(self):
        ids=["reference","candidate"]
        rows=[]
        for p in b._native.PANELS:
            for w in b._native.WIDTHS:
                for i in range(b._native.N):
                    rows += [{**r,"panel":p,"width":w,"index":i}
                             for r in (row(ids[0],.7,.2,.3),row(ids[1],.8,.6,.7))]
        for group in b.summarize(rows,ids).values():
            self.assertEqual(group["policies"]["absurd-coherence-floor"]["referenceRetained"],0)
            self.assertEqual(group["correlations"]["char-3"]["absurd"],{"defined":0,"mean":None})
        with self.assertRaises(ValueError):
            b.summarize(rows[:-1],ids)
        with self.assertRaises(ValueError):
            b.validated_rows({},b"{}",b"{}")


if __name__=="__main__":
    unittest.main()
