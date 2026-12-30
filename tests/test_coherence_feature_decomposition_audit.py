import importlib.util
from pathlib import Path
import unittest
spec=importlib.util.spec_from_file_location("audit",Path(__file__).resolve().parents[1]/"experiments/mnemonic/audit-coherence-feature-decomposition.py")
a=importlib.util.module_from_spec(spec)
spec.loader.exec_module(a)

def observation():
    return dict(width=32,index=0,nativeReferenceSha256="a"*64,nativeCandidateSha256="b"*64,coherenceDelta=.1,rawDelta=.2,factorDelta=-.1,
        components={k:(.2 if k=="form" else -.1 if k=="bigramPenalty" else 0) for k in a.COMPONENTS},localityDelta=None)

class DecompositionAuditTests(unittest.TestCase):
    def test_reconstruction_and_tampering(self):
        o=observation()
        a.check_observation(o,32,0,{})
        o["components"]["form"]+=.01
        with self.assertRaises(ValueError):
            a.check_observation(o,32,0,{})
    def test_replay_fixture_domains(self):
        xs=[x for p in a.PANELS for x in a.fixture_panel(p)]
        self.assertEqual(len(xs),512)
        self.assertEqual(len(set(xs)),512)
    def test_weight_group_validation(self):
        a.weight_groups([dict(key="bias",group="bias",weight=0),dict(key="word:fox",group="words",weight=.1)])
        with self.assertRaises(ValueError):
            a.weight_groups([dict(key="bias",group="form",weight=0)])
    def test_empty_and_undefined(self):
        s=a.summarize([])
        self.assertEqual(s["32"]["coherenceDelta"]["fresh"]["observationsA"],0)
        self.assertIsNone(s["33"]["factorDelta"]["replay"]["withinSeed"])

if __name__=="__main__":
    unittest.main()
