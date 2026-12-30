import importlib.util
from pathlib import Path
from unittest import TestCase, main
from unittest.mock import patch
from copy import deepcopy

path = Path(__file__).resolve().parents[1] / "experiments/mnemonic/potbot-qualified-rewrites.py"
spec = importlib.util.spec_from_file_location("bridge", path)
b = importlib.util.module_from_spec(spec)
spec.loader.exec_module(b)

def fake(id):
    s = b.profile_spec(id)
    observed = {"identity": "synthetic-test-only"}
    row = {"model":s["model"],"role":s["role"],"specialization":s["scope"],"difficulty":s["difficulty"],
           "artifact":s["artifact"],"qualification_status":s["qualificationStatus"],"evidence_sha256":s["evidenceSha256"],
           "suite_sha256":s["suiteSha256"],"case_count":s["caseCount"],"passed":s["passed"],
           "wilson_lower_95":s["wilsonLower95"],"target":s["target"],"runtime":{"target":observed}}
    q = {"quality_eligible":True,"scope":s["scope"],"difficulty":"standard","evidence_sha256":s["evidenceSha256"],
         "case_count":110,"passed":110,"availability_checked":False,"live_admission_granted":False,
         "external_action_authority_granted":False}
    if s["deterministicFeasibility"]:
        q.update(quality_guaranteed_by_deterministic_constraints=True,standalone_model_style_or_edit_qualified=False)
    return s,row,q,observed

class BridgeTests(TestCase):
    def test_two_distinct_scopes_and_no_other_roles(self):
        x=b.snapshot()
        self.assertEqual(len(x["profiles"]),2)
        self.assertNotEqual(x["profiles"][0]["scope"],x["profiles"][1]["scope"])
        self.assertFalse(x["profiles"][0]["deterministicFeasibility"])
        self.assertTrue(x["profiles"][1]["deterministicFeasibility"])
        self.assertTrue(all(e["status"]=="development_failed" for e in x["excluded"]))
        with self.assertRaises(ValueError): b.profile_spec("general-paraphrase")

    def test_exact_catalogue_and_no_authority(self):
        for id in b.MODELS:
            s,row,q,_=fake(id)
            b.check_catalogue(s,row,q)
            for field,value in [("live_admission_granted",True),("availability_checked",True),("scope","generic"),("evidence_sha256","changed")]:
                with self.assertRaises(ValueError): b.check_catalogue(s,row,{**q,field:value})
            for field,value in [("model","other"),("passed",109),("artifact",{}),("difficulty","simple")]:
                with self.assertRaises(ValueError): b.check_catalogue(s,{**row,field:value},q)
            with self.assertRaises(ValueError): b.check_catalogue(s,row,None)

    def test_profile_api_called_with_exact_scope_and_target(self):
        for id in b.MODELS:
            s,row,q,observed=fake(id)
            calls=[]
            def exact(target,*,scope,difficulty):
                calls.append((target,scope,difficulty))
                return q
            with patch.object(b,"_official_api",return_value=(lambda:({},row),exact)):
                r=b.qualified_profile(id,deepcopy(observed))
                self.assertFalse(r["live_admission_granted"])
                self.assertEqual(calls,[(observed,s["scope"],"standard")])
                with self.assertRaises(ValueError): b.qualified_profile(id,{"identity":"other"})
            with patch.object(b,"_official_api",return_value=(lambda:None,exact)):
                with self.assertRaises(ValueError): b.qualified_profile(id,observed)

    def test_composite_cannot_be_mislabeled_model_quality(self):
        s,row,q,_=fake(b.MODELS[1])
        with self.assertRaises(ValueError):
            b.check_catalogue(s,row,{**q,"standalone_model_style_or_edit_qualified":True})

if __name__=="__main__":
    main()
